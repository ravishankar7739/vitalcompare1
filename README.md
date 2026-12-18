# VitalCompare — Medical Checkup & Diagnostic Lab Aggregator (College Project)

**VitalCompare** is a responsive web application designed as a college project prototype for comparing full-body medical checkups, specialized diagnostic packages, and lab platforms across cities.

## Key Features Implemented

1. **Area & Live Pincode API Integration**
   - Switch between 8 major Indian cities (`Delhi NCR`, `Mumbai`, `Bengaluru`, `Hyderabad`, `Pune`, `Chennai`, `Kolkata`, `Jaipur`) or enter **any 6-digit Indian pincode** to fetch real locality, district, and state details from the public **India Post Pincode API** (`https://api.postalpincode.in/pincode/{pin}`), with automatic offline prefix fallback.
2. **Medical Checkup Explorer**
   - Browse curated packages across categories: Full Body, Diabetes, Heart Health, Thyroid, Vitamins, Women's Wellness, Senior Care, and Seasonal Fever.
   - Real-time search, category filters, non-fasting toggle, and price/parameter sorting.
3. **Multi-Platform Comparison Matrix**
   - Compare 8 diagnostic platforms (`Tata 1mg Labs`, `Dr. Lal PathLabs`, `Apollo Diagnostics`, `Thyrocare`, `PharmEasy Labs`, `Redcliffe Labs`, `Healthians`, `Metropolis Healthcare`).
   - Automatically highlights **Best Value**, **Fastest Digital Report**, and **Highest Rated** labs in the selected city.
4. **Side-by-Side Package Comparator**
   - Select up to 3 checkup packages into a sticky bottom tray and compare price, parameter counts, fasting rules, and included tests side-by-side.
5. **Value-Added Health Tools**
   - **Lab Report Value Checker**: Check Fasting Blood Sugar, HbA1c, Total Cholesterol, TSH, Vitamin D, and Hemoglobin against reference ranges.
   - **BMI & Daily Calorie Estimator**: Uses Asian-Indian BMI cut-offs and Mifflin-St Jeor BMR calculation.
   - **Smart Checkup Recommender**: Recommends a package based on age group, symptoms, and budget.
   - **Prescription Upload (OCR Concept Demo)** & **Pre-Test Preparation Guide**.
6. **Home Collection Booking Simulator**
   - Schedule a sample collection slot and generate a printable booking receipt stored in `localStorage`.

## Project Structure

- `index.html` — Semantic page structure, sections, and modal shell
- `styles.css` — Responsive design system and layout styles
- `data.js` — Sample platform, city, package, and lab reference datasets
- `app.js` — Filtering, comparison engine, calculators, and backend API integration
- `backend/VitalCompareServer.java` — Zero-dependency Java 25 HTTP & REST API server (`GET/POST/DELETE /api/bookings`, `/api/pincode/{pin}` proxy+cache, `/api/packages`, `/api/platforms`, `/api/recommend`, `/api/rx-analyze`, `/api/health`)
- `backend/data/bookings.json` — Persistent server-side JSON booking store

## How to Run Full-Stack Locally

```powershell
javac -d backend/out backend/VitalCompareServer.java
java -cp backend/out VitalCompareServer --port 8000
```

Then open **http://127.0.0.1:8000/** in your browser.

## Ideas for Backend / Viva Extension

- **Backend & Database**: Node.js (Express) or Python (FastAPI) + PostgreSQL/MongoDB tables for `Users`, `Cities`, `Platforms`, `Packages`, `PlatformPricing`, and `Bookings`.
- **OCR Prescription Reader**: Use Tesseract.js or a Vision API to extract test names from uploaded prescriptions.
- **User Accounts & Report Vault**: Let users store past PDF reports and plot health trends over time (e.g., HbA1c or Vitamin D charts).
- **Live Partner Integration & Notifications**: WhatsApp/SMS reminders for 10-hour fasting before morning sample collection.
