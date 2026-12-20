# Permit value per single-family home, 2021-2025 combined, from the Census Building Permits Survey.
# The tool uses it as the cost to build one ADU. Writes data/bps_single_family.json.
# Counties with fewer than 100 such homes, or values too low to be real, are left out, so the tool uses the state average there.
# Run from the project folder: Rscript R/bps_single_family.R     Needs the jsonlite package.
library(jsonlite)

years <- 2021:2025
min_homes <- 100
min_value <- 50000   # a few counties report values too low to be real, such as $11,000 a home

# One yearly county file. Uses the copy in data_cache/ if there is one.
# Columns 2 and 3 are the state and county codes. 8 and 9 are single-family homes and their value in dollars.
read_bps <- function(year) {
  file <- sprintf("data_cache/bps_co%da.txt", year)
  if (!file.exists(file)) file <- sprintf("https://www2.census.gov/econ/bps/County/co%da.txt", year)
  lines <- readLines(file, warn = FALSE, encoding = "latin1")
  lines <- lines[grepl("^[0-9]{4}", lines, useBytes = TRUE)]
  x <- read.csv(text = lines, header = FALSE, colClasses = "character", strip.white = TRUE, quote = "")
  data.frame(state = x$V2, county = paste0(x$V2, x$V3), homes = as.numeric(x$V8), value = as.numeric(x$V9))
}
bps <- do.call(rbind, lapply(years, read_bps))

per_home <- function(id, min = 1) {
  homes <- tapply(bps$homes, id, sum); value <- tapply(bps$value, id, sum)
  keep <- homes >= min & value / homes >= min_value
  as.list(round(value[keep] / homes[keep]))
}
out <- c(list(source = "Census Building Permits Survey, 2021-2025, single-family homes. Permit value per home, in dollars."),
         per_home(bps$county, min_homes), per_home(bps$state), list(US = round(sum(bps$value) / sum(bps$homes))))
write_json(out, "data/bps_single_family.json", auto_unbox = TRUE, digits = NA)
