// Sample dataset for VitalCompare (College Project Prototype)
// Prices and turnaround times are illustrative estimates for comparison demonstration.

const CITIES = [
  { name: "Delhi NCR", pincodePrefixes: ["110", "121", "122", "201"], expressSlots: true },
  { name: "Mumbai", pincodePrefixes: ["400", "401", "410"], expressSlots: true },
  { name: "Bengaluru", pincodePrefixes: ["560"], expressSlots: true },
  { name: "Hyderabad", pincodePrefixes: ["500"], expressSlots: true },
  { name: "Pune", pincodePrefixes: ["411", "412"], expressSlots: false },
  { name: "Chennai", pincodePrefixes: ["600"], expressSlots: false },
  { name: "Kolkata", pincodePrefixes: ["700", "711"], expressSlots: false },
  { name: "Jaipur", pincodePrefixes: ["302"], expressSlots: false }
];

const PLATFORMS = [
  {
    id: "tata1mg",
    name: "Tata 1mg Labs",
    accreditation: "NABL & CAP Certified Partner Labs",
    cities: ["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata", "Jaipur"],
    homeCollectionFee: 0,
    homeFeeNote: "Free above ₹499",
    reportHours: 14,
    doctorConsult: "Free MD Report Review",
    rating: 4.7,
    reviews: "18.4k",
    priceMultiplier: 0.95
  },
  {
    id: "lalpath",
    name: "Dr. Lal PathLabs",
    accreditation: "NABL & CAP Accredited (National Chain)",
    cities: ["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Kolkata", "Jaipur"],
    homeCollectionFee: 100,
    homeFeeNote: "₹100 (Free above ₹1,500)",
    reportHours: 12,
    doctorConsult: "Paid Add-on (₹199)",
    rating: 4.6,
    reviews: "24.1k",
    priceMultiplier: 1.12
  },
  {
    id: "apollo",
    name: "Apollo Diagnostics",
    accreditation: "NABL Accredited Hospital Network",
    cities: ["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata"],
    homeCollectionFee: 0,
    homeFeeNote: "Free on packages",
    reportHours: 16,
    doctorConsult: "Free Tele-Consult",
    rating: 4.6,
    reviews: "14.2k",
    priceMultiplier: 1.08
  },
  {
    id: "thyrocare",
    name: "Thyrocare",
    accreditation: "CAP, NABL & ISO 9001 Automated Lab",
    cities: ["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata", "Jaipur"],
    homeCollectionFee: 0,
    homeFeeNote: "Free (Aarogyam)",
    reportHours: 24,
    doctorConsult: "Summary Notes Only",
    rating: 4.4,
    reviews: "31.0k",
    priceMultiplier: 0.84
  },
  {
    id: "pharmeasy",
    name: "PharmEasy Labs",
    accreditation: "NABL Certified Partner Network",
    cities: ["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata"],
    homeCollectionFee: 0,
    homeFeeNote: "Free with Plus / >₹599",
    reportHours: 18,
    doctorConsult: "Free Report Walkthrough",
    rating: 4.5,
    reviews: "11.8k",
    priceMultiplier: 0.90
  },
  {
    id: "redcliffe",
    name: "Redcliffe Labs",
    accreditation: "NABL & ISO Certified Smart Labs",
    cities: ["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Jaipur"],
    homeCollectionFee: 0,
    homeFeeNote: "Free Express Slot",
    reportHours: 10,
    doctorConsult: "Free Personalized Call",
    rating: 4.6,
    reviews: "15.5k",
    priceMultiplier: 0.88
  },
  {
    id: "healthians",
    name: "Healthians",
    accreditation: "NABL Certified Home-First Diagnostics",
    cities: ["Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Jaipur"],
    homeCollectionFee: 0,
    homeFeeNote: "Free Home Pickup",
    reportHours: 12,
    doctorConsult: "Free Diet & Report Call",
    rating: 4.5,
    reviews: "19.2k",
    priceMultiplier: 0.86
  },
  {
    id: "metropolis",
    name: "Metropolis Healthcare",
    accreditation: "NABL & CAP Reference Pathology",
    cities: ["Mumbai", "Delhi NCR", "Bengaluru", "Pune", "Chennai", "Kolkata"],
    homeCollectionFee: 150,
    homeFeeNote: "₹150 (Waived >₹2,000)",
    reportHours: 15,
    doctorConsult: "Paid Consult Available",
    rating: 4.7,
    reviews: "9.6k",
    priceMultiplier: 1.15
  }
];

const PACKAGES = [
  {
    id: "basic-full-body",
    name: "Essential Full Body Checkup",
    category: "full-body",
    categoryLabel: "Full Body",
    parameters: 68,
    mrp: 1799,
    basePrice: 799,
    fastingRequired: true,
    fastingText: "10–12 hrs Fasting",
    idealFor: "Ages 18–45 • Annual Screening",
    popularity: 99,
    sampleType: "Blood & Urine",
    includes: ["CBC (Complete Blood Count)", "Liver Function (LFT)", "Kidney Function (KFT)", "Lipid Profile", "Fasting Blood Sugar", "Thyroid (T3, T4, TSH)", "Urine Routine"]
  },
  {
    id: "comprehensive-full-body",
    name: "Comprehensive Full Body + Vitamins",
    category: "full-body",
    categoryLabel: "Full Body",
    parameters: 92,
    mrp: 3699,
    basePrice: 1599,
    fastingRequired: true,
    fastingText: "10–12 hrs Fasting",
    idealFor: "Working Adults • Preventive Care",
    popularity: 96,
    sampleType: "Blood & Urine",
    includes: ["All Essential Full Body Tests", "HbA1c (3-Month Sugar Avg)", "Vitamin D (25-OH)", "Vitamin B12", "Iron Studies & Ferritin", "Calcium & Electrolytes", "hs-CRP Cardiac Marker"]
  },
  {
    id: "diabetes-advance",
    name: "Complete Diabetes Care Panel",
    category: "diabetes",
    categoryLabel: "Diabetes",
    parameters: 42,
    mrp: 1599,
    basePrice: 699,
    fastingRequired: true,
    fastingText: "8–10 hrs Fasting",
    idealFor: "Pre-diabetic & Diabetic Monitoring",
    popularity: 90,
    sampleType: "Blood & Urine",
    includes: ["Fasting Blood Glucose", "HbA1c", "Average Blood Glucose", "Kidney Microalbumin", "Lipid Profile", "Creatinine & BUN", "Urine Sugar & Ketones"]
  },
  {
    id: "heart-cardiac",
    name: "Cardiac Risk & Lipid Advanced",
    category: "heart",
    categoryLabel: "Heart Health",
    parameters: 38,
    mrp: 2499,
    basePrice: 1199,
    fastingRequired: true,
    fastingText: "10–12 hrs Fasting",
    idealFor: "BP, Stress & Cholesterol Tracking",
    popularity: 88,
    sampleType: "Blood",
    includes: ["Lipid Profile (HDL, LDL, Triglycerides)", "hs-CRP Inflammation Marker", "Apolipoprotein A1 & B", "Lipoprotein(a)", "Homocysteine", "HbA1c", "Electrolytes"]
  },
  {
    id: "thyroid-hormone",
    name: "Thyroid Total & Energy Panel",
    category: "thyroid",
    categoryLabel: "Thyroid",
    parameters: 16,
    mrp: 1199,
    basePrice: 499,
    fastingRequired: false,
    fastingText: "No Fasting Needed",
    idealFor: "Weight Shift, Fatigue & Hair Fall",
    popularity: 93,
    sampleType: "Blood",
    includes: ["Free T3 (FT3)", "Free T4 (FT4)", "Ultra-Sensitive TSH", "Anti-TPO Antibodies", "CBC", "Ferritin"]
  },
  {
    id: "vitamin-immunity",
    name: "Vitamin D, B12 & Immunity Shield",
    category: "vitamins",
    categoryLabel: "Vitamins",
    parameters: 28,
    mrp: 1999,
    basePrice: 899,
    fastingRequired: false,
    fastingText: "No Fasting Needed",
    idealFor: "Bone Strength, Fatigue & Immunity",
    popularity: 91,
    sampleType: "Blood",
    includes: ["Vitamin D Total", "Vitamin B12", "Serum Calcium", "Iron & TIBC", "Zinc & Magnesium", "CBC"]
  },
  {
    id: "womens-wellness",
    name: "Women's Wellness & PCOS Panel",
    category: "women",
    categoryLabel: "Women's Care",
    parameters: 76,
    mrp: 3299,
    basePrice: 1499,
    fastingRequired: true,
    fastingText: "8–10 hrs Fasting",
    idealFor: "Women 18–50 • Hormonal & Iron Check",
    popularity: 89,
    sampleType: "Blood & Urine",
    includes: ["CBC & Hemoglobin", "Iron, Ferritin & Folate", "Thyroid Profile", "LH, FSH & Prolactin", "Vitamin D & Calcium", "HbA1c", "LFT & KFT"]
  },
  {
    id: "senior-citizen",
    name: "Senior Citizen Comprehensive Care",
    category: "senior",
    categoryLabel: "Senior Care",
    parameters: 98,
    mrp: 4499,
    basePrice: 1999,
    fastingRequired: true,
    fastingText: "10–12 hrs Fasting",
    idealFor: "Ages 60+ • Bone, Heart & Organ Care",
    popularity: 86,
    sampleType: "Blood & Urine",
    includes: ["Complete Heart & Lipid Markers", "Kidney & Liver Profiles", "HbA1c & Fasting Glucose", "Vitamin D & B12", "PSA / CA-125 Screening Option", "Rheumatoid Factor & Uric Acid", "Electrolytes"]
  },
  {
    id: "fever-panel",
    name: "Fever & Seasonal Infection Panel",
    category: "vitamins",
    categoryLabel: "Infection Care",
    parameters: 34,
    mrp: 1499,
    basePrice: 649,
    fastingRequired: false,
    fastingText: "No Fasting Needed",
    idealFor: "Persistent Fever / Weakness",
    popularity: 82,
    sampleType: "Blood & Urine",
    includes: ["CBC with Platelet Count", "Dengue NS1 & IgM", "Malaria Antigen", "Typhoid Widal / TyphiDot", "CRP", "Urine Routine"]
  }
];

const LAB_REFERENCE_RANGES = {
  fbs: {
    name: "Fasting Blood Glucose",
    unit: "mg/dL",
    sample: 108,
    normalText: "70 – 99 mg/dL",
    evaluate(val) {
      if (val < 70) return { status: "Low (Hypoglycemia)", cls: "res-high", advice: "Reading is below typical fasting range. Eat a balanced snack and consult a doctor if dizzy.", followUp: "HbA1c & Doctor Consultation" };
      if (val <= 99) return { status: "Normal", cls: "res-normal", advice: "Your fasting sugar is within the healthy reference range.", followUp: "Routine annual checkup" };
      if (val <= 125) return { status: "Borderline (Prediabetes Range)", cls: "res-borderline", advice: "Slightly elevated fasting glucose. Lifestyle changes and an HbA1c test are recommended.", followUp: "Complete Diabetes Care Panel" };
      return { status: "High (Diabetic Range)", cls: "res-high", advice: "Significantly elevated fasting sugar. Please consult a physician for confirmatory testing.", followUp: "Complete Diabetes Care Panel + Physician Visit" };
    }
  },
  hba1c: {
    name: "HbA1c (3-Month Avg Sugar)",
    unit: "%",
    sample: 6.1,
    normalText: "Below 5.7%",
    evaluate(val) {
      if (val < 5.7) return { status: "Normal", cls: "res-normal", advice: "Healthy 3-month average blood glucose control.", followUp: "Annual preventive checkup" };
      if (val <= 6.4) return { status: "Borderline (Prediabetes Range)", cls: "res-borderline", advice: "Indicates prediabetes range. Dietary fiber, walking, and repeat test in 3–6 months help.", followUp: "Complete Diabetes Care Panel" };
      return { status: "High (Diabetic Range)", cls: "res-high", advice: "HbA1c ≥ 6.5% typically falls in the diabetic range. Consult an endocrinologist or GP.", followUp: "Diabetes Panel + Kidney Microalbumin" };
    }
  },
  cholesterol: {
    name: "Total Cholesterol",
    unit: "mg/dL",
    sample: 218,
    normalText: "Below 200 mg/dL",
    evaluate(val) {
      if (val < 200) return { status: "Desirable / Normal", cls: "res-normal", advice: "Total cholesterol is within the desirable cardiovascular target.", followUp: "Routine Lipid Profile yearly" };
      if (val <= 239) return { status: "Borderline High", cls: "res-borderline", advice: "Check LDL/HDL ratio and triglycerides. Limit trans fats and increase cardio exercise.", followUp: "Cardiac Risk & Lipid Advanced" };
      return { status: "High", cls: "res-high", advice: "Elevated cholesterol increases long-term cardiac risk. Consult a doctor for a full lipid review.", followUp: "Cardiac Risk & Lipid Advanced" };
    }
  },
  tsh: {
    name: "TSH (Thyroid Stimulating Hormone)",
    unit: "mIU/L",
    sample: 5.8,
    normalText: "0.4 – 4.5 mIU/L",
    evaluate(val) {
      if (val < 0.4) return { status: "Low (Possible Hyperthyroid)", cls: "res-high", advice: "Low TSH can suggest an overactive thyroid. Verify with Free T3 & Free T4.", followUp: "Thyroid Total & Energy Panel" };
      if (val <= 4.5) return { status: "Normal", cls: "res-normal", advice: "TSH falls within standard adult reference limits.", followUp: "Routine screening" };
      if (val <= 10) return { status: "Borderline / Subclinical High", cls: "res-borderline", advice: "Mildly elevated TSH. Doctors often check Free T4 and Anti-TPO antibodies.", followUp: "Thyroid Total & Energy Panel" };
      return { status: "High (Possible Hypothyroid)", cls: "res-high", advice: "Elevated TSH often points to hypothyroidism. Consult a physician for evaluation.", followUp: "Thyroid Total & Energy Panel" };
    }
  },
  vitd: {
    name: "Vitamin D - 25(OH)",
    unit: "ng/mL",
    sample: 16,
    normalText: "30 – 100 ng/mL",
    evaluate(val) {
      if (val < 20) return { status: "Deficient", cls: "res-high", advice: "Vitamin D deficiency is very common and linked to bone ache and fatigue. Consult a doctor for dosage.", followUp: "Vitamin D, B12 & Immunity Shield" };
      if (val < 30) return { status: "Insufficient (Borderline)", cls: "res-borderline", advice: "Below optimal range (30+ ng/mL). Morning sunlight and dietary intake help.", followUp: "Vitamin D, B12 & Immunity Shield" };
      if (val <= 100) return { status: "Sufficient / Normal", cls: "res-normal", advice: "Optimal Vitamin D level for bone and immune health.", followUp: "Maintain regular sunlight & diet" };
      return { status: "Excessive (High)", cls: "res-high", advice: "Very high Vitamin D can occur from over-supplementation. Pause supplements and ask your doctor.", followUp: "Serum Calcium & Doctor Review" };
    }
  },
  hb: {
    name: "Hemoglobin",
    unit: "g/dL",
    sample: 11.2,
    normalText: "12.0 – 17.0 g/dL (Adult)",
    evaluate(val) {
      if (val < 12.0) return { status: "Low (Possible Anemia)", cls: "res-borderline", advice: "Lower hemoglobin can cause fatigue and breathlessness. Check Iron, Ferritin, and Vitamin B12.", followUp: "Women's Wellness / Vitamin & Iron Panel" };
      if (val <= 17.5) return { status: "Normal", cls: "res-normal", advice: "Healthy hemoglobin level (note: ideal range varies slightly by biological sex).", followUp: "Annual CBC" };
      return { status: "Elevated", cls: "res-high", advice: "Higher than typical range. Hydration status or further hematology review may be needed.", followUp: "Doctor Consultation" };
    }
  }
};
