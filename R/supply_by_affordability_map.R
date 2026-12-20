# National housing supply by affordability: what share of each state's housing units is affordable?
# Affordable means within reach of a household earning $50,000:
#   Rented units: under $1,250 a month (30% of income)
#   Owned units:  worth under $150,000 (3 times income, a common rule of thumb)
# Housing supply here means occupied units with a known rent or value.
# Sized for the placeholder on slide 2. Dark = the least affordable supply.
# Needs a Census key. Run once in the console, not in this file: census_api_key("YOUR KEY", install = TRUE)

library(tidycensus)
library(tidyverse)
library(sf)
library(tigris)

if (basename(getwd()) == "R") setwd("..")                # work from the project folder

# 1. The ACS columns to add up
rented <- sprintf("B25063_%03d", 3:20)                   # rented units, under $100 up to $1,249 a month
owned  <- sprintf("B25075_%03d", 2:16)                   # owned units, under $10,000 up to $149,999
all    <- c("B25063_002", "B25075_001")                  # all rented units with a rent, all owned units

get_supply <- function(where, shapes = FALSE) {
  get_acs(geography = where, variables = c(rented, owned, all),
          year = 2023, survey = "acs5", output = "wide", geometry = shapes) |>
    mutate(affordable = rowSums(pick(all_of(paste0(c(rented, owned), "E")))),
           supply     = rowSums(pick(all_of(paste0(all, "E")))),
           share      = affordable / supply * 100)
}

# 2. Map every state
states <- get_supply("state", shapes = TRUE) |>
  filter(GEOID != "72") |>                               # leave out Puerto Rico
  shift_geometry()                                       # move Alaska and Hawaii under the map

colors <- c("#ffffd9", "#edf8b1", "#c7e9b4", "#7fcdbb", "#41b6c4", "#1d91c0", "#225ea8", "#253494", "#081d58")

map <- ggplot(states) +
  geom_sf(aes(fill = share), color = "white", linewidth = 0.3) +
  scale_fill_gradientn(colors = rev(colors), labels = \(x) paste0(x, "%"),
                       name = "Share of housing supply affordable on a $50,000 income (dark = least)",
                       guide = guide_colorbar(title.position = "top", barwidth = 18, barheight = 0.7)) +
  labs(caption = paste("Affordable: rent under $1,250 a month, or an owned unit worth under $150,000.",
                       "Source: American Community Survey, 2019-2023, tables B25063 and B25075", sep = "\n")) +
  theme_void(base_size = 13) +
  theme(legend.position = "bottom", plot.margin = margin(6, 6, 6, 6),
        plot.caption = element_text(size = 9, hjust = 0.5, margin = margin(t = 6)))
print(map)
ggsave("docs/supply_by_affordability_map.png", map, width = 8.1, height = 5, dpi = 300, bg = "white")

# 3. The national number for the slide
us <- get_supply("us")
cat(sprintf("\nIn the US, %.0f%% of the housing supply is affordable on a $50,000 income (%.1f of %.1f million units).\n",
            us$share, us$affordable / 1e6, us$supply / 1e6))
cat(sprintf("Least: %s (%.0f%%). Most: %s (%.0f%%).\n",
            states$NAME[which.min(states$share)], min(states$share),
            states$NAME[which.max(states$share)], max(states$share)))
