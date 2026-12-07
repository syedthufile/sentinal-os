export interface AnomalyReport {
  timestamp: string;
  value: number;
  expected: number;
  severity: 'low' | 'medium' | 'high' | 'critical';
  explanation: string;
}

export class IntelligenceEngine {
  // Z-Score Anomaly Detection
  static detectAnomalies(data: number[], labels: string[], threshold = 2.0): AnomalyReport[] {
    if (data.length === 0) return [];

    const mean = data.reduce((a, b) => a + b, 0) / data.length;
    const stdDev = Math.sqrt(data.reduce((sq, n) => sq + Math.pow(n - mean, 2), 0) / data.length);
    
    const anomalies: AnomalyReport[] = [];

    data.forEach((val, idx) => {
      const zScore = Math.abs((val - mean) / (stdDev || 1));
      if (zScore > threshold) {
        let severity: 'low' | 'medium' | 'high' | 'critical' = 'medium';
        if (zScore > 4) severity = 'critical';
        else if (zScore > 3) severity = 'high';

        const diff = Math.abs(val - mean).toFixed(1);
        const direction = val > mean ? 'spike' : 'drop';
        const expl = `Extreme temperature ${direction} detected during ${labels[idx] || 'this period'}, exceeding historical average by ${diff}°C.`;

        anomalies.push({
          timestamp: labels[idx] || `Point ${idx}`,
          value: val,
          expected: mean,
          severity,
          explanation: expl
        });
      }
    });

    return anomalies;
  }

  // Simulated forecasting based on recent trend vector
  static generateForecast(data: number[], steps: number): number[] {
    if (data.length < 2) return Array(steps).fill(0);
    
    const n = data.length;
    let sumX = 0, sumY = 0, sumXY = 0, sumX2 = 0;
    for (let i = 0; i < n; i++) {
      sumX += i;
      sumY += data[i];
      sumXY += i * data[i];
      sumX2 += i * i;
    }
    const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
    const lastVal = data[data.length - 1];

    const forecast = [];
    for (let i = 1; i <= steps; i++) {
      const noise = (Math.random() - 0.5) * 1.5;
      forecast.push(lastVal + (slope * i) + noise);
    }
    return forecast;
  }
}
