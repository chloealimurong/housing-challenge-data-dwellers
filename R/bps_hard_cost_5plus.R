# Apartment permit value per home, 2021-2025 combined, from the Census Building Permits Survey.
# Counts only buildings with 5 or more homes. Counties with fewer than 20 such homes are left out,
# so the tool uses the state average there. Writes data/bps_hard_cost.json.
# Run from the project folder: Rscript R/bps_hard_cost_5plus.R     Needs the jsonlite package.
library(jsonlite)

years <- 2021:2025
base <- "https://www2.census.gov/econ/bps"

# The files have two header lines, then rows of commas. Text columns keep their leading zeros.
read_bps <- function(url) {
  lines <- readLines(url, warn = FALSE)
  lines <- lines[grepl("^[0-9]{6},", lines)]
  read.csv(text = lines, header = FALSE, colClasses = "character", strip.white = TRUE)
}
per_home <- function(d, min_homes = 1) {
  t <- aggregate(cbind(homes, value) ~ id, d, sum)
  t <- t[t$homes >= min_homes, ]
  setNames(as.list(round(t$value / t$homes)), t$id)
}

# State file: columns 16 and 17 are homes and value (in $1,000s) for 5+ home buildings
states <- do.call(rbind, lapply(years, function(y) {
  x <- read_bps(sprintf("%s/State/st%da.txt", base, y))
  data.frame(id = x$V2, homes = as.numeric(x$V16), value = as.numeric(x$V17) * 1000)
}))
# County file: one more name column, and value is in dollars
counties <- do.call(rbind, lapply(years, function(y) {
  x <- read_bps(sprintf("%s/County/co%da.txt", base, y))
  data.frame(id = paste0(x$V2, x$V3), homes = as.numeric(x$V17), value = as.numeric(x$V18))
}))

out <- c(per_home(counties, 20), per_home(states))
stopifnot(abs(out$US - 150311) < 2000)   # should match the US value we checked by hand
write_json(c(list(apartmentsOnly = TRUE, year = 2023), out), "data/bps_hard_cost.json", auto_unbox = TRUE)