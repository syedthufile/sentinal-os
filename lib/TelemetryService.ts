export interface LiveTelemetry {
  city: string;
  country: string;
  temperature: number;
  apparent_temperature: number;
  humidity: number;
  wind_speed: number;
  precipitation: number;
  risk_score: number;
  status: 'Nominal' | 'Elevated' | 'Critical';
}

export class TelemetryService {
  static async fetchLiveCityData(cityName: string): Promise<LiveTelemetry | null> {
    try {
      // 1. Geocode City Name
      const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cityName)}&count=1&language=en&format=json`);
      const geoData = await geoRes.json();
      
      if (!geoData.results || geoData.results.length === 0) {
        return null;
      }
      
      const { latitude, longitude, name, country } = geoData.results[0];

      // 2. Fetch Live Weather Data
      const weatherRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,wind_speed_10m`);
      const weatherData = await weatherRes.json();
      
      const current = weatherData.current;

      // 3. Calculate an arbitrary "Risk Score" based on extremes for the presentation
      let riskScore = 15; // Baseline
      
      if (current.temperature_2m > 35) riskScore += 40;
      else if (current.temperature_2m > 30) riskScore += 20;
      
      if (current.wind_speed_10m > 40) riskScore += 30;
      
      if (current.precipitation > 10) riskScore += 35;
      
      riskScore = Math.min(riskScore, 100);
      
      let status: 'Nominal' | 'Elevated' | 'Critical' = 'Nominal';
      if (riskScore > 75) status = 'Critical';
      else if (riskScore > 40) status = 'Elevated';

      return {
        city: name,
        country: country,
        temperature: current.temperature_2m,
        apparent_temperature: current.apparent_temperature,
        humidity: current.relative_humidity_2m,
        wind_speed: current.wind_speed_10m,
        precipitation: current.precipitation,
        risk_score: riskScore,
        status: status
      };

    } catch (e) {
      console.error("Failed to fetch live telemetry:", e);
      return null;
    }
  }
}
