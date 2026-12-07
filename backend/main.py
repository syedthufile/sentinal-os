from fastapi import FastAPI, Request
from fastapi.responses import FileResponse, JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import IsolationForest, RandomForestClassifier
from sklearn.model_selection import train_test_split
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    balanced_accuracy_score,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
import numpy as np
import os
import contextlib
import requests
import google.generativeai as genai
from geopy.geocoders import Nominatim
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
import tempfile
import datetime
import math

# ─────────────────────────────────────────────
# Global state
# ─────────────────────────────────────────────
dataset_state = {
    "df": None,
    "anomalies": [],
    "numerical_cols": [],
    "is_loaded": False,
    "base_multiplier": 1.0,
    "top_cities_geo": [],
    "rf_model": None,
    "rf_feature_cols": [],
    "rf_accuracy": 0.0,
    "rf_classes": [],
    "rf_metrics": {},
    "rf_city_values": [],
    "heatwave_stats": {},
    "severity_model": None,
    "severity_classes": [],
    "severity_feature_cols": [],
}

# Features used for heatwave classification
HEATWAVE_FEATURES = [
    "Tmax", "Tmin", "Rain", "Tavg",
    "Temp_Range", "Tmax_7day_avg", "Tmin_7day_avg",
    "Rain_Indicator", "Month"
]

CALENDAR_FEATURES = ["DayOfYear_sin", "DayOfYear_cos"]

geolocator = Nominatim(user_agent="climate_sentinel_ai")


def _prepare_heatwave_features(df: pd.DataFrame) -> tuple[pd.DataFrame, list[str], list[str]]:
    numeric_features = [feature for feature in HEATWAVE_FEATURES if feature in df.columns]
    feature_frame = df[numeric_features].copy()

    if "Date" in df.columns:
        dates = pd.to_datetime(df["Date"], errors="coerce")
        angle = 2 * np.pi * dates.dt.dayofyear / 365.25
        feature_frame["DayOfYear_sin"] = np.sin(angle)
        feature_frame["DayOfYear_cos"] = np.cos(angle)
        numeric_features.extend(CALENDAR_FEATURES)

    categorical_features = []
    if "City" in df.columns:
        feature_frame["City"] = df["City"].fillna("Unknown").astype(str)
        categorical_features.append("City")

    return feature_frame, numeric_features, categorical_features


def _new_heatwave_model(
    numeric_features: list[str], categorical_features: list[str]
) -> Pipeline:
    transformers = []
    if categorical_features:
        transformers.append(
            ("category", OneHotEncoder(handle_unknown="ignore"), categorical_features)
        )
    if numeric_features:
        transformers.append(("numeric", "passthrough", numeric_features))

    preprocessor = ColumnTransformer(transformers, remainder="drop")
    classifier = RandomForestClassifier(
        n_estimators=180,
        max_depth=16,
        min_samples_leaf=3,
        max_features="sqrt",
        class_weight="balanced_subsample",
        random_state=42,
        n_jobs=-1,
    )
    return Pipeline([("preprocessor", preprocessor), ("classifier", classifier)])


def _compute_heatwave_stats(df: pd.DataFrame) -> dict:
    """Derive rich heatwave statistics from the loaded dataframe."""
    stats = {}
    if "Heatwave" not in df.columns:
        return stats

    hw = df[df["Heatwave"] == 1]
    stats["total_heatwave_days"] = int(len(hw))
    stats["total_days"] = int(len(df))
    stats["heatwave_pct"] = round(len(hw) / len(df) * 100, 2) if len(df) else 0

    if "Tmax" in df.columns:
        stats["avg_tmax_heatwave"] = round(float(hw["Tmax"].mean()), 2) if len(hw) else 0
        stats["avg_tmax_normal"] = round(float(df[df["Heatwave"] == 0]["Tmax"].mean()), 2)
        stats["max_tmax_ever"] = round(float(df["Tmax"].max()), 2)

    if "Severity" in df.columns:
        sev_counts = df["Severity"].value_counts().to_dict()
        stats["severity_distribution"] = {str(k): int(v) for k, v in sev_counts.items()}

    if "Year" in df.columns and "Heatwave" in df.columns:
        trend = df.groupby("Year")["Heatwave"].sum().reset_index()
        stats["heatwave_by_year"] = {
            "years": trend["Year"].tolist(),
            "counts": trend["Heatwave"].tolist()
        }

    if "Month" in df.columns and "Heatwave" in df.columns:
        month_map = {1:"Jan",2:"Feb",3:"Mar",4:"Apr",5:"May",6:"Jun",
                     7:"Jul",8:"Aug",9:"Sep",10:"Oct",11:"Nov",12:"Dec"}
        monthly = df.groupby("Month")["Heatwave"].sum().reset_index()
        stats["heatwave_by_month"] = {
            "months": [month_map.get(m, str(m)) for m in monthly["Month"].tolist()],
            "counts": monthly["Heatwave"].tolist()
        }

    if "City" in df.columns and "Heatwave" in df.columns:
        city_hw = df.groupby("City")["Heatwave"].sum().sort_values(ascending=False).head(10)
        stats["heatwave_by_city"] = {
            "cities": city_hw.index.tolist(),
            "counts": city_hw.values.tolist()
        }

    if "Season" in df.columns and "Heatwave" in df.columns:
        season_hw = df.groupby("Season")["Heatwave"].sum().to_dict()
        stats["heatwave_by_season"] = {str(k): int(v) for k, v in season_hw.items()}

    return stats


@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup: load CSV, train upgraded heatwave model."""
    file_path = os.path.join(os.path.dirname(__file__), "..", "dataset", "final_temperature_dataset.csv")
    if os.path.exists(file_path):
        try:
            print(f"[Sentinel] Loading dataset from {file_path}...")
            df = pd.read_csv(file_path)

            num_cols = [
                column
                for column in df.select_dtypes(include=[np.number]).columns.tolist()
                if column != "_id"
            ]

            if num_cols:
                df_clean = df.dropna(subset=num_cols).copy()
                iso_model = IsolationForest(contamination=0.01, random_state=42)
                preds = iso_model.fit_predict(df_clean[num_cols])
                df_clean["is_anomaly"] = preds == -1
                anomalies = df_clean[df_clean["is_anomaly"]]

                dataset_state["df"] = df_clean
                dataset_state["numerical_cols"] = num_cols
                dataset_state["anomalies"] = anomalies.head(20).to_dict(orient="records")
                dataset_state["is_loaded"] = True

                std_dev = df_clean[num_cols[0]].std() if num_cols else 10.0
                dataset_state["base_multiplier"] = 1.0 + (std_dev / 50.0)

                # ── Heatwave stats ─────────────────────────────────────
                dataset_state["heatwave_stats"] = _compute_heatwave_stats(df_clean)

                # ── Upgraded Heatwave Binary Classifier ───────────────
                if "Heatwave" in df_clean.columns:
                    feature_frame, numeric_features, categorical_features = (
                        _prepare_heatwave_features(df_clean)
                    )
                    available_features = feature_frame.columns.tolist()
                    training_columns = ["Heatwave"]
                    if "Year" in df_clean.columns:
                        training_columns.append("Year")
                    df_ml = feature_frame.join(df_clean[training_columns]).dropna(
                        subset=numeric_features + ["Heatwave"]
                    )
                    if len(df_ml) > 50:
                        X = df_ml[available_features]
                        y = df_ml["Heatwave"].astype(int)

                        if "Year" in df_ml.columns:
                            years = np.sort(df_ml["Year"].dropna().unique())
                        else:
                            years = np.array([])

                        if len(years) > 1:
                            validation_year_count = min(
                                max(1, math.ceil(len(years) * 0.2)), len(years) - 1
                            )
                            validation_years = years[-validation_year_count:]
                            validation_mask = df_ml["Year"].isin(validation_years)
                            X_train, X_test = X.loc[~validation_mask], X.loc[validation_mask]
                            y_train, y_test = y.loc[~validation_mask], y.loc[validation_mask]
                            validation_start_year = int(validation_years[0])
                            validation_end_year = int(validation_years[-1])
                        else:
                            X_train, X_test, y_train, y_test = train_test_split(
                                X, y, test_size=0.2, random_state=42, stratify=y
                            )
                            validation_start_year = None
                            validation_end_year = None

                        validation_model = _new_heatwave_model(
                            numeric_features, categorical_features
                        )
                        validation_model.fit(X_train, y_train)
                        validation_probabilities = validation_model.predict_proba(X_test)
                        validation_classes = [
                            int(value)
                            for value in validation_model.named_steps["classifier"].classes_
                        ]
                        if 1 in validation_classes:
                            heatwave_index = validation_classes.index(1)
                            y_probability = validation_probabilities[:, heatwave_index]
                        else:
                            y_probability = np.zeros(len(y_test))

                        y_test_binary = y_test.astype(int)
                        y_prediction = y_probability >= 0.5
                        metrics = {
                            "accuracy": float(accuracy_score(y_test_binary, y_prediction)),
                            "precision": float(
                                precision_score(y_test_binary, y_prediction, zero_division=0)
                            ),
                            "recall": float(
                                recall_score(y_test_binary, y_prediction, zero_division=0)
                            ),
                            "f1": float(f1_score(y_test_binary, y_prediction, zero_division=0)),
                            "balanced_accuracy": float(
                                balanced_accuracy_score(y_test_binary, y_prediction)
                            ),
                            "average_precision": float(
                                average_precision_score(y_test_binary, y_probability)
                            )
                            if y_test_binary.sum()
                            else 0.0,
                            "validation_start_year": validation_start_year,
                            "validation_end_year": validation_end_year,
                        }

                        rf = _new_heatwave_model(numeric_features, categorical_features)
                        rf.fit(X, y)
                        dataset_state["rf_model"] = rf
                        dataset_state["rf_feature_cols"] = available_features
                        dataset_state["rf_accuracy"] = round(metrics["accuracy"] * 100, 2)
                        dataset_state["rf_classes"] = [
                            int(value) for value in rf.named_steps["classifier"].classes_
                        ]
                        dataset_state["rf_metrics"] = metrics
                        dataset_state["rf_city_values"] = (
                            sorted(df_clean["City"].dropna().astype(str).unique().tolist())
                            if "City" in df_clean.columns
                            else []
                        )
                        print(
                            f"[Sentinel] Balanced heatwave RF trained on "
                            f"{len(available_features)} inputs. "
                            f"Temporal holdout precision={metrics['precision']:.3f}, "
                            f"recall={metrics['recall']:.3f}, "
                            f"average precision={metrics['average_precision']:.3f}."
                        )

                # ── Severity Multi-class Classifier ───────────────────
                if "Severity" in df_clean.columns:
                    sev_cols = [f for f in HEATWAVE_FEATURES if f in df_clean.columns]
                    df_sev = df_clean.dropna(subset=sev_cols + ["Severity"])
                    if len(df_sev) > 50:
                        X_s = df_sev[sev_cols]
                        y_s = df_sev["Severity"]
                        sev_rf = RandomForestClassifier(
                            n_estimators=100, max_depth=10, random_state=42,
                            class_weight="balanced", n_jobs=-1
                        )
                        sev_rf.fit(X_s, y_s)
                        dataset_state["severity_model"] = sev_rf
                        dataset_state["severity_classes"] = list(sev_rf.classes_)
                        dataset_state["severity_feature_cols"] = sev_cols
                        print(f"[Sentinel] Severity model trained on {len(sev_cols)} features, "
                              f"classes: {sev_rf.classes_}")

                # ── Geocoding top cities ───────────────────────────────
                if "City" in df.columns:
                    top_cities = df["City"].value_counts().head(10).index.tolist()
                    for city in top_cities:
                        try:
                            location = geolocator.geocode(city, timeout=5)
                            if location:
                                avg_temp = df[df["City"] == city]["Tmax"].mean() if "Tmax" in df.columns else 35.0
                                dataset_state["top_cities_geo"].append({
                                    "city": city,
                                    "lat": location.latitude,
                                    "lon": location.longitude,
                                    "temp": avg_temp,
                                })
                        except Exception as e:
                            print(f"[Sentinel] Geocoding failed for {city}: {e}")

                print(f"[Sentinel] Dataset loaded. {len(anomalies)} anomalies in {len(df_clean)} rows.")
            else:
                print("[Sentinel] No numerical columns found in dataset.")
        except Exception as e:
            print(f"[Sentinel] Failed to load dataset: {e}")
    else:
        print(f"[Sentinel] Dataset not found at {file_path}")

    yield


# ─────────────────────────────────────────────
# App
# ─────────────────────────────────────────────
app = FastAPI(title="Climate Sentinel Core AI", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─────────────────────────────────────────────
# Request models
# ─────────────────────────────────────────────
class ChatRequest(BaseModel):
    message: str
    api_key: str = ""


class LiveForecastItem(BaseModel):
    date: datetime.date
    tmax: float
    tmin: float
    rain: float
    tavg: float | None = None
    temp_range: float | None = None
    tmax_7day_avg: float | None = None
    tmin_7day_avg: float | None = None
    rain_indicator: int | None = None
    month: int | None = None


class LiveForecastRequest(BaseModel):
    forecast: list[LiveForecastItem]
    city: str | None = None


# ─────────────────────────────────────────────
# Core endpoints
# ─────────────────────────────────────────────
@app.get("/")
def read_root():
    return {
        "status": "Climate Sentinel Core Online",
        "dataset_loaded": dataset_state["is_loaded"],
        "rf_accuracy": dataset_state["rf_accuracy"],
        "rf_features": dataset_state["rf_feature_cols"],
    }


@app.get("/metrics")
def get_metrics():
    stats = dataset_state.get("heatwave_stats", {})
    if not dataset_state["is_loaded"]:
        return {
            "global_heat_index": "+1.24°C",
            "climate_risk_score": "84/100",
            "heatwave_probability": "78%",
            "rainfall_stability": "-12.4%",
            "urban_heat_stress": "Critical",
            "env_health_index": "Poor",
        }

    m = dataset_state["base_multiplier"]
    hw_pct = stats.get("heatwave_pct", 0)
    return {
        "global_heat_index": f"+{round(1.24 * m, 2)}°C",
        "climate_risk_score": f"{min(round(84 * m), 100)}/100",
        "heatwave_probability": f"{hw_pct}%",
        "rainfall_stability": f"-{round(12.4 * m, 1)}%",
        "urban_heat_stress": "Critical Level 4",
        "env_health_index": "Deteriorating",
        "model_accuracy": f"{dataset_state['rf_accuracy']}%",
        "model_precision": round(dataset_state["rf_metrics"].get("precision", 0) * 100, 2),
        "model_recall": round(dataset_state["rf_metrics"].get("recall", 0) * 100, 2),
        "model_f1": round(dataset_state["rf_metrics"].get("f1", 0) * 100, 2),
        "model_validation_start_year": dataset_state["rf_metrics"].get(
            "validation_start_year"
        ),
        "model_validation_end_year": dataset_state["rf_metrics"].get("validation_end_year"),
        "total_heatwave_days": stats.get("total_heatwave_days", 0),
        "avg_tmax_heatwave": stats.get("avg_tmax_heatwave", 0),
    }


@app.get("/anomalies")
def get_anomalies():
    if not dataset_state["is_loaded"]:
        return {"anomalies": [{"region": "System", "issue": "No dataset loaded", "time": "N/A"}]}

    formatted = []
    for idx, row in enumerate(dataset_state["anomalies"]):
        city = row.get("City", f"Sector #{idx+1}")
        tmax = row.get("Tmax", "Unknown")
        severity = row.get("Severity", "Unknown")
        formatted.append({
            "region": city,
            "issue": f"Critical heatwave spike detected. Tmax: {tmax}°C | Severity: {severity}",
            "time": "Recent scan",
        })
    return {"anomalies": formatted}


@app.get("/predict/{year}")
def predict_year(year: int):
    m = dataset_state["base_multiplier"] if dataset_state["is_loaded"] else 1.0
    years_ahead = max(0, year - 2026)
    heatwave_risk = round(20.0 + (years_ahead * 3.0 * m), 1)
    rainfall_drop = round((years_ahead * 1.8 * m), 1)
    return {
        "year": year,
        "heatwave_risk": min(heatwave_risk, 99.9),
        "rainfall_drop": min(rainfall_drop, 99.9),
        "status": "Using Custom Dataset Model" if dataset_state["is_loaded"] else "Using Baseline AI",
    }


# ─────────────────────────────────────────────
# Heatwave model – live prediction
# ─────────────────────────────────────────────
@app.post("/predict-live-heatwave")
def predict_live_heatwave(req: LiveForecastRequest):
    rf_model = dataset_state.get("rf_model")
    sev_model = dataset_state.get("severity_model")
    feature_cols = dataset_state.get("rf_feature_cols", [])
    severity_classes = dataset_state.get("severity_classes", [])
    severity_feature_cols = dataset_state.get("severity_feature_cols", [])
    known_cities = dataset_state.get("rf_city_values", [])
    city_names = {known_city.casefold(): known_city for known_city in known_cities}
    city = (req.city or "Unknown").strip() or "Unknown"
    city = city_names.get(
        city.casefold(),
        next(
            (known_city for known_city in known_cities if known_city.casefold() in city.casefold()),
            city,
        ),
    )

    results = []

    for f in req.forecast:
        # Derive missing features from available data
        tavg = f.tavg if f.tavg is not None else (f.tmax + f.tmin) / 2.0
        temp_range = f.temp_range if f.temp_range is not None else (f.tmax - f.tmin)
        tmax_7day = f.tmax_7day_avg if f.tmax_7day_avg is not None else f.tmax
        tmin_7day = f.tmin_7day_avg if f.tmin_7day_avg is not None else f.tmin
        rain_ind = f.rain_indicator if f.rain_indicator is not None else (1 if f.rain > 0 else 0)
        month = f.month if f.month is not None else f.date.month
        angle = 2 * np.pi * f.date.timetuple().tm_yday / 365.25

        row_dict = {
            "Tmax": f.tmax,
            "Tmin": f.tmin,
            "Rain": f.rain,
            "Tavg": tavg,
            "Temp_Range": temp_range,
            "Tmax_7day_avg": tmax_7day,
            "Tmin_7day_avg": tmin_7day,
            "Rain_Indicator": rain_ind,
            "Month": month,
            "DayOfYear_sin": np.sin(angle),
            "DayOfYear_cos": np.cos(angle),
            "City": city,
        }

        if rf_model and feature_cols:
            X = pd.DataFrame([{column: row_dict[column] for column in feature_cols}])
            proba = rf_model.predict_proba(X)[0]
            classes = dataset_state["rf_classes"]
            # index of class 1 (heatwave)
            if 1 in classes:
                idx1 = classes.index(1)
                risk_prob = float(proba[idx1]) * 100
            else:
                risk_prob = 0.0
            is_heatwave = risk_prob >= 50.0
        else:
            # Baseline fallback
            if f.tmax > 42:
                risk_prob = 92.0
            elif f.tmax > 38:
                risk_prob = 60.0
            elif f.tmax > 35:
                risk_prob = 35.0
            else:
                risk_prob = 10.0
            is_heatwave = risk_prob > 50.0

        # Override: extreme heat
        if f.tmax > 44.0:
            risk_prob = max(risk_prob, 97.0)
            is_heatwave = True

        # Severity prediction
        severity = "Normal"
        if sev_model and severity_classes:
            X_s = pd.DataFrame(
                [{column: row_dict[column] for column in severity_feature_cols}]
            )
            severity = str(sev_model.predict(X_s)[0])

        results.append({
            "date": f.date.isoformat(),
            "risk_prob": round(risk_prob, 1),
            "is_heatwave": is_heatwave,
            "severity": severity,
            "tmax": f.tmax,
            "tmin": f.tmin,
            "rain": f.rain,
            "tavg": round(tavg, 1),
        })

    model_status = (
        f"Balanced city-aware Random Forest; temporal validation "
        f"precision={dataset_state['rf_metrics'].get('precision', 0) * 100:.1f}%, "
        f"recall={dataset_state['rf_metrics'].get('recall', 0) * 100:.1f}%"
        if rf_model
        else "Baseline model (ML model not trained)"
    )
    return {"predictions": results, "status": model_status}


# ─────────────────────────────────────────────
# Feature importance
# ─────────────────────────────────────────────
@app.get("/feature-importance")
def feature_importance():
    rf_model = dataset_state.get("rf_model")
    feature_cols = dataset_state.get("rf_feature_cols", [])
    if not rf_model or not feature_cols:
        return {"features": [], "importances": [], "status": "Model not trained"}

    preprocessor = rf_model.named_steps["preprocessor"]
    classifier = rf_model.named_steps["classifier"]
    feature_names = preprocessor.get_feature_names_out()
    labels = [
        name.replace("category__City_", "City: ").replace("numeric__", "")
        for name in feature_names
    ]
    paired = sorted(
        zip(labels, classifier.feature_importances_), key=lambda item: item[1], reverse=True
    )
    metrics = dataset_state.get("rf_metrics", {})
    return {
        "features": [p[0] for p in paired],
        "importances": [round(float(p[1]) * 100, 2) for p in paired],
        "accuracy": dataset_state["rf_accuracy"],
        "precision": round(metrics.get("precision", 0) * 100, 2),
        "recall": round(metrics.get("recall", 0) * 100, 2),
        "f1": round(metrics.get("f1", 0) * 100, 2),
        "balanced_accuracy": round(metrics.get("balanced_accuracy", 0) * 100, 2),
        "average_precision": round(metrics.get("average_precision", 0) * 100, 2),
        "validation_start_year": metrics.get("validation_start_year"),
        "validation_end_year": metrics.get("validation_end_year"),
        "n_features": len(labels),
        "status": "OK",
    }


# ─────────────────────────────────────────────
# Heatwave statistics
# ─────────────────────────────────────────────
@app.get("/heatwave-stats")
def heatwave_stats():
    if not dataset_state["is_loaded"]:
        return {"status": "Dataset not loaded"}
    return {**dataset_state["heatwave_stats"], "status": "OK"}


# ─────────────────────────────────────────────
# Chart data
# ─────────────────────────────────────────────
@app.get("/chart-data")
def get_chart_data():
    if not dataset_state["is_loaded"]:
        return {"x": [2010, 2011, 2012, 2013, 2014, 2015], "y": [14.1, 14.2, 14.4, 14.3, 14.6, 14.8], "name": "Fallback Data"}
    df = dataset_state["df"]
    x_data = df["Date"].head(500).tolist() if "Date" in df.columns else list(range(len(df.head(500))))
    y_col = "Tmax" if "Tmax" in df.columns else dataset_state["numerical_cols"][0]
    return {"x": x_data, "y": df[y_col].head(500).tolist(), "name": str(y_col)}


# ─────────────────────────────────────────────
# Geo data
# ─────────────────────────────────────────────
@app.get("/geo-data")
def get_geo_data():
    if not dataset_state["top_cities_geo"]:
        return {"cities": [
            {"city": "New Delhi", "lat": 28.6139, "lon": 77.2090, "temp": 45.2},
            {"city": "Paris", "lat": 48.8566, "lon": 2.3522, "temp": 38.5},
            {"city": "Phoenix", "lat": 33.4484, "lon": -112.0740, "temp": 47.1},
        ]}
    return {"cities": dataset_state["top_cities_geo"]}


# ─────────────────────────────────────────────
# NASA live events
# ─────────────────────────────────────────────
@app.get("/live-events")
def get_live_events():
    try:
        res = requests.get("https://eonet.gsfc.nasa.gov/api/v3/events?limit=5", timeout=5)
        if res.ok:
            events = res.json().get("events", [])
            formatted = [{"title": e["title"], "category": e["categories"][0]["title"]} for e in events if e.get("categories")]
            return {"events": formatted}
    except Exception as e:
        print(f"EONET error: {e}")
    return {"events": [{"title": "Wildfire detected in California", "category": "Wildfires"}]}


# ─────────────────────────────────────────────
# Generative AI chat
# ─────────────────────────────────────────────
@app.post("/chat")
def chat_with_ai(req: ChatRequest):
    if not req.api_key:
        return {"response": "Please enter a valid Gemini API Key in the Settings module to activate true Generative AI."}
    try:
        genai.configure(api_key=req.api_key)
        model = genai.GenerativeModel("gemini-1.5-flash")
        stats = dataset_state.get("heatwave_stats", {})
        context = (
            f"You are the Climate Sentinel AI Assistant. "
            f"The dataset contains {stats.get('total_days', 'N/A')} records with "
            f"{stats.get('total_heatwave_days', 'N/A')} heatwave days ({stats.get('heatwave_pct', '?')}%). "
            f"The balanced heatwave model was validated on years "
            f"{dataset_state['rf_metrics'].get('validation_start_year', 'N/A')}–"
            f"{dataset_state['rf_metrics'].get('validation_end_year', 'N/A')}, with "
            f"{dataset_state['rf_metrics'].get('precision', 0) * 100:.1f}% precision and "
            f"{dataset_state['rf_metrics'].get('recall', 0) * 100:.1f}% recall. "
            f"Provide concise, expert climate insights."
        )
        prompt = f"{context}\n\nUser: {req.message}\nAssistant:"
        response = model.generate_content(prompt)
        return {"response": response.text}
    except Exception as e:
        return {"response": f"Error connecting to Gemini API: {str(e)}"}


# ─────────────────────────────────────────────
# PDF report
# ─────────────────────────────────────────────
@app.get("/generate-report")
def generate_report():
    fd, path = tempfile.mkstemp(suffix=".pdf")
    os.close(fd)
    c = canvas.Canvas(path, pagesize=letter)
    c.setFont("Helvetica-Bold", 24)
    c.drawString(100, 700, "Climate Sentinel AI OS")
    c.setFont("Helvetica", 16)
    c.drawString(100, 670, "Executive Risk Assessment Report")
    c.setFont("Helvetica", 12)
    c.drawString(100, 620, f"Date Generated: {datetime.datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    if dataset_state["is_loaded"]:
        stats = dataset_state.get("heatwave_stats", {})
        c.drawString(100, 580, f"Dataset Rows Analyzed: {len(dataset_state['df'])}")
        c.drawString(100, 560, f"Total Critical Anomalies Detected: {len(dataset_state['anomalies'])}")
        c.drawString(100, 540, f"Total Heatwave Days: {stats.get('total_heatwave_days', 'N/A')}")
        c.drawString(100, 520, f"Heatwave Prevalence: {stats.get('heatwave_pct', 'N/A')}%")
        c.drawString(100, 500, f"Model Features Used: {', '.join(dataset_state['rf_feature_cols'])}")
        metrics = dataset_state.get("rf_metrics", {})
        c.drawString(
            100,
            480,
            f"Temporal Holdout: {metrics.get('validation_start_year', 'N/A')}–"
            f"{metrics.get('validation_end_year', 'N/A')}",
        )
        c.drawString(
            100,
            460,
            f"Heatwave Precision: {metrics.get('precision', 0) * 100:.1f}%",
        )
        c.drawString(100, 440, f"Heatwave Recall: {metrics.get('recall', 0) * 100:.1f}%")
    else:
        c.drawString(100, 580, "No dataset loaded. Baseline metrics used.")
    c.drawString(100, 410, "CONFIDENTIAL & PROPRIETARY. GENERATED BY AI.")
    c.save()
    return FileResponse(path, media_type="application/pdf", filename="Climate_Sentinel_Report.pdf")
