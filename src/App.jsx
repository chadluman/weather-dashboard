import { useEffect, useMemo, useState } from "react"

const API_KEY = import.meta.env.VITE_OPENWEATHER_API_KEY
const QUICK_CITIES = [
  { label: "Clarksville", value: "Clarksville, TN" },
  { label: "Nashville", value: "Nashville, TN" },
  { label: "Seattle", value: "Seattle, WA" },
  { label: "Miami", value: "Miami, FL" },
  { label: "Denver", value: "Denver, CO" },
]

const WEATHER_TONE = {
  Clear: "clear",
  Clouds: "clouds",
  Rain: "rain",
  Drizzle: "rain",
  Thunderstorm: "storm",
  Snow: "snow",
  Mist: "clouds",
  Fog: "clouds",
  Haze: "clouds",
  Smoke: "clouds",
  Dust: "clouds",
  Sand: "clouds",
  Ash: "clouds",
  Squall: "storm",
  Tornado: "storm",
}

function titleCase(value) {
  return String(value || "")
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ")
}

function formatUnixTime(seconds) {
  if (!seconds) return "N/A"
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(seconds * 1000))
}

function milesLabel(value) {
  if (!value && value !== 0) return "N/A"
  return `${value} mi`
}

function localTimeLabel(date) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    month: "short",
    day: "numeric",
  }).format(date)
}

function normalizeWeather(data) {
  return {
    city: data.name,
    country: data.sys?.country,
    condition: data.weather?.[0]?.main || "Current",
    description: data.weather?.[0]?.description || "",
    icon: data.weather?.[0]?.icon || "02d",
    temp: Math.round(data.main.temp),
    feelsLike: Math.round(data.main.feels_like),
    humidity: data.main.humidity,
    wind: Math.round(data.wind?.speed || 0),
    pressure: data.main.pressure,
    visibility: Number.isFinite(data.visibility)
      ? Math.round(data.visibility / 1609.344)
      : null,
    sunrise: data.sys?.sunrise,
    sunset: data.sys?.sunset,
    tempMin: Math.round(data.main.temp_min),
    tempMax: Math.round(data.main.temp_max),
  }
}

function openWeatherQuery(city) {
  const parts = city.split(",").map((part) => part.trim()).filter(Boolean)

  if (parts.length === 2 && /^[A-Za-z]{2}$/.test(parts[1])) {
    return `${parts[0]},${parts[1].toUpperCase()},US`
  }

  return city
}

async function fetchWeather(city) {
  if (API_KEY) {
    const url = new URL("https://api.openweathermap.org/data/2.5/weather")
    url.searchParams.set("q", openWeatherQuery(city))
    url.searchParams.set("appid", API_KEY)
    url.searchParams.set("units", "imperial")

    const response = await fetch(url)
    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.message || "Unable to fetch weather data.")
    }

    return normalizeWeather(data)
  }

  const response = await fetch(`/api/weather?city=${encodeURIComponent(city)}`)
  const data = await response.json()

  if (!response.ok) {
    throw new Error(data.message || "Unable to fetch weather data.")
  }

  return data
}

function EmptyState({ lost = false }) {
  return (
    <article className="empty-state">
      <p className="eyebrow">{lost ? "Signal lost" : "Awaiting signal"}</p>
      <h3>{lost ? "That forecast slipped away." : "No blank slate here."}</h3>
      <p>
        {lost
          ? "Check the city name or try one of the quick searches while the dashboard stays ready."
          : "Pick a city or type your own. The dashboard will shift mood, color, and details once the first weather report lands."}
      </p>
    </article>
  )
}

function WeatherResult({ weather }) {
  if (!weather) return <EmptyState />

  const tone = WEATHER_TONE[weather.condition] || "clouds"
  const place = weather.country ? `${weather.city}, ${weather.country}` : weather.city
  const range =
    Number.isFinite(weather.tempMin) && Number.isFinite(weather.tempMax)
      ? `${weather.tempMin}\u00b0 / ${weather.tempMax}\u00b0`
      : "N/A"

  return (
    <article className={`weather-card ${tone}`}>
      <div className="weather-head">
        <div>
          <p className="eyebrow">{titleCase(weather.condition || "Current")}</p>
          <h2>{place}</h2>
          <p className="description">{titleCase(weather.description)}</p>
        </div>
        <img
          className="weather-icon"
          src={`https://openweathermap.org/img/wn/${weather.icon}@4x.png`}
          alt={weather.description}
          width="104"
          height="104"
        />
      </div>

      <div className="temperature-row">
        <p className="temperature">{weather.temp}&deg;</p>
        <p className="feels-like">
          Feels like
          <br />
          <strong>{weather.feelsLike}&deg;F</strong>
        </p>
      </div>

      <div className="stats">
        <div className="stat">
          <span>Humidity</span>
          <strong>{weather.humidity}%</strong>
          <small>Moisture load</small>
        </div>
        <div className="stat">
          <span>Wind</span>
          <strong>{weather.wind} mph</strong>
          <small>Surface speed</small>
        </div>
        <div className="stat">
          <span>Pressure</span>
          <strong>{weather.pressure || "N/A"}</strong>
          <small>hPa reading</small>
        </div>
      </div>

      <div className="daily-band">
        <div className="mini">
          Range<strong>{range}</strong>
        </div>
        <div className="mini">
          Visibility<strong>{milesLabel(weather.visibility)}</strong>
        </div>
        <div className="mini">
          Sunrise<strong>{formatUnixTime(weather.sunrise)}</strong>
        </div>
        <div className="mini">
          Sunset<strong>{formatUnixTime(weather.sunset)}</strong>
        </div>
      </div>
    </article>
  )
}

export default function App() {
  const [city, setCity] = useState("")
  const [weather, setWeather] = useState(null)
  const [message, setMessage] = useState("")
  const [hasError, setHasError] = useState(false)
  const [loading, setLoading] = useState(false)
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30000)
    return () => window.clearInterval(interval)
  }, [])

  const statusClass = useMemo(() => {
    if (loading) return "message loading"
    if (hasError) return "message error"
    return ""
  }, [hasError, loading])

  async function runSearch(nextCity) {
    const searchCity = nextCity.trim()
    if (!searchCity) return

    setCity(searchCity)
    setLoading(true)
    setHasError(false)
    setMessage("Pulling live conditions from the atmosphere...")
    setWeather(null)

    try {
      const data = await fetchWeather(searchCity)
      setWeather(data)
      setMessage("")
    } catch (error) {
      setHasError(true)
      setMessage(error.message)
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event) {
    event.preventDefault()
    runSearch(city)
  }

  return (
    <main>
      <div className="app">
        <header className="topbar">
          <div className="brand">
            <div className="mark">W</div>
            <div>
              <p className="eyebrow">Live Conditions</p>
              <h1>Weather Dashboard</h1>
            </div>
          </div>
          <div className="time-pill">{localTimeLabel(now)}</div>
        </header>

        <section className="hero">
          <section className="panel search-panel">
            <p className="eyebrow">Atmospheric command center</p>
            <h2>Read the room before you step outside.</h2>
            <p className="lede">
              Search a city to get the current temperature, wind, humidity,
              pressure, visibility, and sunrise/sunset rhythm in one polished view.
            </p>

            <form onSubmit={handleSubmit}>
              <input
                type="text"
                placeholder="Try Clarksville, Nashville, Seattle..."
                autoComplete="off"
                value={city}
                onChange={(event) => setCity(event.target.value)}
              />
              <button id="search-button" type="submit" disabled={loading}>
                {loading ? "Scanning..." : "Scan Weather"}
              </button>
            </form>

            <div className="quick-cities" aria-label="Quick city searches">
              {QUICK_CITIES.map((quickCity) => (
                <button
                  className="city-chip"
                  key={quickCity.value}
                  type="button"
                  onClick={() => runSearch(quickCity.value)}
                >
                  {quickCity.label}
                </button>
              ))}
            </div>

            {message && <div className={statusClass}>{message}</div>}
          </section>

          <section className="panel weather-stage" aria-live="polite">
            <div className="sky-orbit" />
            <div className="sun-core" />
            <div className="cloud one" />
            <div className="cloud two" />
            <div className="radar" />
            <div className="result-wrap">
              {hasError ? <EmptyState lost /> : <WeatherResult weather={weather} />}
            </div>
          </section>
        </section>
      </div>
    </main>
  )
}
