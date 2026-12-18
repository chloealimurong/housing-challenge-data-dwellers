# Refresh data/fred.json from FRED. Run from the project folder: Rscript R/fred.R
# No API key needed. Needs the jsonlite package.
library(jsonlite)

fred <- function(id) {
  x <- read.csv(paste0("https://fred.stlouisfed.org/graph/fredgraph.csv?id=", id), na.strings = ".")
  names(x) <- c("date", "value")
  x$date <- as.Date(x$date)
  x[!is.na(x$value), ]
}

# Construction cost index: average of each full year
cost <- fred("WPUIP231120")
cost$year <- format(cost$date, "%Y")
full <- names(which(table(cost$year) == 12))
cost <- cost[cost$year %in% full & cost$year >= "2017", ]
cost_index <- as.list(round(tapply(cost$value, cost$year, mean), 1))

# Homes completed between the 2015 and 2017 American Housing Surveys (thousands)
series <- c(Northeast = "COMPUNETNSA", Midwest = "COMPUMWTNSA", South = "COMPUSTNSA", West = "COMPUWTNSA")
completions <- lapply(series, function(id) {
  x <- fred(id)
  round(sum(x$value[x$date >= as.Date("2015-07-01") & x$date <= as.Date("2017-06-01")]), 1)
})

write_json(list(
  source = paste("FRED, Federal Reserve Bank of St. Louis. Read", format(Sys.Date(), "%B %Y")),
  costSeries = "WPUIP231120 (inputs to multifamily residential construction, Dec 2014 = 100), yearly average",
  costIndex = cost_index,
  completionSeries = "COMPUNETNSA, COMPUMWTNSA, COMPUSTNSA, COMPUWTNSA (thousands of homes, Jul 2015 - Jun 2017 total)",
  completions = completions
), "data/fred.json", auto_unbox = TRUE, pretty = TRUE)