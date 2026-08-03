# Different Roads to the Same Toll

An interactive three-scene narrative visualization built with D3.js and *The New York Times* state-level COVID-19 dataset.

## Story structure

1. **The final toll:** a ranked bar chart establishes the states with the largest cumulative reported death totals.
2. **The first shock:** an early-period line chart highlights New York's spring 2020 trajectory.
3. **Later waves:** a line chart shows how California, Texas, and Florida accumulated larger totals later and allows free state exploration.

The implementation explicitly includes scenes, persistent annotations, state parameters, navigation triggers, a state-selection trigger, and details-on-demand tooltips.

## Run locally

The CSV file is loaded with `d3.csv`, so the page must be served over HTTP rather than opened directly from the filesystem.

From this folder, run:

```powershell
python -m http.server 8000
```

Then open `http://localhost:8000/`.

## Files

- `index.html` — semantic page structure and story controls
- `css/style.css` — responsive visual design
- `js/main.js` — D3 rendering, parameters, annotations, and triggers
- `data/us-states.csv` — NYT state-level COVID-19 data
- `essay.md` — English assignment essay

## Allowed libraries

The page uses D3.js v7 and no other JavaScript visualization or interface library.

## Data source

[nytimes/covid-19-data](https://github.com/nytimes/covid-19-data)
