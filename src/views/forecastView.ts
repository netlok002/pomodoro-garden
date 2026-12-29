import { weatherArt } from '../art/art.ts'
import { WEATHER_LABELS, type Forecast } from '../weather/weather.ts'

// Today large in the middle with its name, yesterday and tomorrow small and faded either
// side. The whole forecast is one button that opens the weather picker.
export function renderForecast(button: HTMLButtonElement, forecast: Forecast, overridden: boolean, onClick: () => void) {
  const today = WEATHER_LABELS[forecast.today]
  button.innerHTML = `
    <span class="forecast-day forecast-side" title="Yesterday: ${WEATHER_LABELS[forecast.yesterday]}">${weatherArt(forecast.yesterday)}</span>
    <span class="forecast-day forecast-today">
      ${weatherArt(forecast.today)}
      <span class="forecast-label">${today}${overridden ? ' ·&nbsp;set' : ''}</span>
    </span>
    <span class="forecast-day forecast-side" title="Tomorrow: ${WEATHER_LABELS[forecast.tomorrow]}">${weatherArt(forecast.tomorrow)}</span>
  `
  button.setAttribute('aria-label', `Today is ${today}. Change today's weather`)
  button.title = 'Change today’s weather'
  button.onclick = onClick
}
