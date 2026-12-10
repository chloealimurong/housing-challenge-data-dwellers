# Hard construction cost per unit, by county, from the Census Building Permits Survey
# (developer_fee_decision_maker_v2: "permit value / units in building").
#
# Writes data/bps_hard_cost.json for the scenario tool:
#   { "42101": 231000, ..., "42": 198000, ..., "US": 205000 }
#   5-digit keys = counties, 2-digit keys = states, "US" = national.
#
# Run from the repo root:  Rscript R/bps_hard_cost.R

library(dplyr)
library(readr)
library(jsonlite)

years     <- 2021:2025   # years that aren't published yet are skipped
min_units <- 20          # counties with fewer 5+ unit permits use all building types

dir.create("data_cache", showWarnings = FALSE)
dir.create("data", showWarnings = FALSE)

# One BPS annual county file. Columns after the 6 ID columns come in groups of three
# (buildings, units, value) for 1-unit, 2-unit, 3-4 unit and 5+ unit buildings.
read_bps <- function(year) {
  dest <- sprintf("data_cache/bps_co%da.txt", year)
  if (!file.exists(dest)) {
    ok <- tryCatch({
      download.file(sprintf("https://www2.census.gov/econ/bps/County/co%da.txt", year),
                    dest, mode = "wb", quiet = TRUE)
      TRUE
    }, error = function(e) FALSE)
    if (!ok) { message("Skipping ", year, " (not available)"); return(NULL) }
  }
  read_csv(dest, skip = 2, col_names = FALSE, show_col_types = FALSE,
           col_types = cols(.default = "c")) |>
    filter(!is.na(X2), trimws(X2) != "") |>
    transmute(
      fips      = paste0(sprintf("%02d", as.integer(X2)), sprintf("%03d", as.integer(X3))),
      units_all = as.numeric(X8) + as.numeric(X11) + as.numeric(X14) + as.numeric(X17),
      value_all = as.numeric(X9) + as.numeric(X12) + as.numeric(X15) + as.numeric(X18),
      units_mf  = as.numeric(X17),
      value_mf  = as.numeric(X18)
    )
}

bps <- bind_rows(lapply(years, read_bps)) |>
  group_by(fips) |>
  summarise(across(everything(), ~ sum(.x, na.rm = TRUE)), .groups = "drop")

# Multifamily (5+ units) cost per unit where there's enough of it, otherwise all types
county <- bps |>
  mutate(hard_cost = ifelse(units_mf >= min_units, value_mf / units_mf,
                            ifelse(units_all > 0, value_all / units_all, NA))) |>
  filter(is.finite(hard_cost))

# Safety check: BPS reports value in dollars; if it ever comes in thousands, scale it
if (median(county$hard_cost) < 1000) county$hard_cost <- county$hard_cost * 1000

state <- bps |>
  mutate(state = substr(fips, 1, 2)) |>
  group_by(state) |>
  summarise(hard_cost = ifelse(sum(units_mf) >= min_units,
                               sum(value_mf) / sum(units_mf),
                               sum(value_all) / sum(units_all)), .groups = "drop")
if (median(state$hard_cost) < 1000) state$hard_cost <- state$hard_cost * 1000

national <- with(bps, sum(value_mf) / sum(units_mf))
if (national < 1000) national <- national * 1000

out <- c(setNames(as.list(round(county$hard_cost)), county$fips),
         setNames(as.list(round(state$hard_cost)), state$state),
         list(US = round(national)))
write_json(out, "data/bps_hard_cost.json", auto_unbox = TRUE)

message(sprintf("Wrote %d counties, %d states. National 5+ unit cost: $%s per unit",
                nrow(county), nrow(state), format(round(national), big.mark = ",")))