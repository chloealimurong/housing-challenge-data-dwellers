# National housing supply by affordability: what share of each state's housing units
# could a low-income household afford?
#   Low income:   80% of the US median household income (HUD's low-income percentage)
#   Rented units: rent up to 30% of that income
#   Owned units:  worth up to 3 times that income
# Housing supply here means occupied units with a known rent or value.
# Sized for the placeholder on slide 2. Dark = the least affordable supply.
# Needs a Census key. Run once in the console, not in this file: census_api_key("YOUR KEY", install = TRUE)

library(tidycensus)
library(tidyverse)
library(sf)
library(tigris)

if (basename(getwd()) == "R") setwd("..")                # work from the project folder

# 1. Work out the cutoffs from the data
median_income <- get_acs(geography = "us", variables = "B19013_001", year = 2023, survey = "acs5")$estimate
low_income <- median_income * 0.80                       # about $62,830
max_rent   <- low_income * 0.30 / 12                     # about $1,571 a month
max_value  <- low_income * 3                             # about $188,491

# 2. The ACS columns to add up
rented <- sprintf("B25063_%03d", 3:21)                   # rented units, under $100 up to $1,499 a month
owned  <- sprintf("B25075_%03d", 2:17)                   # owned units, under $10,000 up to $174,999
all    <- c("B25063_002", "B25075_001")                  # all rented units with a rent, all owned units

# The cutoffs land inside the next Census group, so count only that part of it.
# This assumes units are spread evenly inside the group.
part_rent  <- (max_rent - 1500) / 500                    # B25063_022 is $1,500 to $1,999
part_value <- (max_value - 175000) / 25000               # B25075_018 is $175,000 to $199,999
stopifnot(between(part_rent, 0, 1), between(part_value, 0, 1))

get_supply <- function(where, shapes = FALSE) {
  get_acs(geography = where, variables = c(rented, "B25063_022", owned, "B25075_018", all),
          year = 2023, survey = "acs5", output = "wide", geometry = shapes) |>
    mutate(affordable = rowSums(pick(all_of(paste0(c(rented, owned), "E")))) +
                        B25063_022E * part_rent + B25075_018E * part_value,
           supply     = rowSums(pick(all_of(paste0(all, "E")))),
           share      = affordable / supply * 100)
}

# 3. Map every state
dollars  <- \(x) paste0("$", format(round(x), big.mark = ",", trim = TRUE))
footnote <- paste0(
  "Low income: ", dollars(low_income), " a year, 80% of the US median household income of ", dollars(median_income),
  " (HUD).\n",
  "Affordable: rent up to ", dollars(max_rent), " a month (30% of income), or an owned unit worth up to ",
  dollars(max_value), " (3 times income).\n",
  "Source: American Community Survey, 2019-2023, tables B19013, B25063 and B25075")

states <- get_supply("state", shapes = TRUE) |>
  filter(GEOID != "72") |>                               # leave out Puerto Rico
  shift_geometry()                                       # move Alaska and Hawaii under the map

colors <- c("#ffffd9", "#edf8b1", "#c7e9b4", "#7fcdbb", "#41b6c4", "#1d91c0", "#225ea8", "#253494", "#081d58")

map <- ggplot(states) +
  geom_sf(aes(fill = share), color = "white", linewidth = 0.3) +
  scale_fill_gradientn(colors = rev(colors), labels = \(x) paste0(x, "%"),
                       name = "Share of housing supply a low-income household can afford (dark = least)",
                       guide = guide_colorbar(title.position = "top", barwidth = 18, barheight = 0.7)) +
  labs(caption = footnote) +
  theme_void(base_size = 13) +
  theme(legend.position = "bottom", plot.margin = margin(6, 6, 6, 6),
        plot.caption = element_text(size = 8.5, lineheight = 1.15, hjust = 0.5, margin = margin(t = 6)))
print(map)
ggsave("docs/supply_by_affordability_map.png", map, width = 8.1, height = 5, dpi = 300, bg = "white")

# 4. The national number for the slide
us <- get_supply("us")
cat(sprintf("\nIn the US, a low-income household (%s) can afford %.0f%% of the housing supply (%.1f of %.1f million units).\n",
            dollars(low_income), us$share, us$affordable / 1e6, us$supply / 1e6))
cat(sprintf("Least: %s (%.0f%%). Most: %s (%.0f%%).\n",
            states$NAME[which.min(states$share)], min(states$share),
            states$NAME[which.max(states$share)], max(states$share)))