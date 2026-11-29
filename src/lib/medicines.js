// Medicines a patient takes. A doctor's prescription (patient.medicines, saved with the patient in Supabase)
// wins; until the doctor sets one, a typical list for the condition is shown.

const BY_CONDITION = {
  'Post-Angioplasty': [['Aspirin', '75 mg, after breakfast'], ['Clopidogrel', '75 mg, after breakfast'], ['Atorvastatin', '40 mg, at night'], ['Metoprolol', '25 mg, twice a day'], ['Pantoprazole', '40 mg, before breakfast']],
  Hypertension: [['Amlodipine', '5 mg, morning'], ['Telmisartan', '40 mg, morning'], ['Hydrochlorothiazide', '12.5 mg, morning']],
  'COPD with Hypertension': [['Tiotropium inhaler', '1 puff, morning'], ['Salbutamol inhaler', 'When breathless'], ['Amlodipine', '5 mg, morning']],
  'Heart Failure (HFrEF)': [['Sacubitril/Valsartan', '50 mg, twice a day'], ['Bisoprolol', '2.5 mg, morning'], ['Furosemide', '40 mg, morning'], ['Spironolactone', '25 mg, morning'], ['Dapagliflozin', '10 mg, morning']],
  'Atrial Fibrillation': [['Apixaban', '5 mg, twice a day'], ['Metoprolol', '50 mg, twice a day'], ['Atorvastatin', '20 mg, at night']],
  'Type 2 Diabetes': [['Metformin', '500 mg, after meals'], ['Glimepiride', '1 mg, before breakfast'], ['Atorvastatin', '10 mg, at night']],
  'Type 2 Diabetes with CKD': [['Insulin glargine', '14 units, at night'], ['Linagliptin', '5 mg, morning'], ['Telmisartan', '40 mg, morning'], ['Calcium carbonate', '500 mg, with lunch']],
  Hypothyroidism: [['Levothyroxine', '75 mcg, empty stomach'], ['Vitamin D3', '60,000 IU, weekly']],
  'PCOS with Thyroid': [['Levothyroxine', '50 mcg, empty stomach'], ['Metformin', '500 mg, after dinner'], ['Inositol', '2 g, twice a day']],
  prenatal: [['Folic acid', '5 mg, morning'], ['Iron', '100 mg, after lunch'], ['Calcium', '500 mg, twice a day'], ['DHA', '200 mg, after dinner']],
};

function defaultsFor(condition) {
  const list = BY_CONDITION[condition] || (/prenatal/i.test(condition || '') ? BY_CONDITION.prenatal : []);
  return list.map(([name, dose]) => ({ name, dose }));
}

// The list to show for a patient: the doctor's prescription if there is one, else the condition's defaults
export function patientMeds(p) {
  return Array.isArray(p?.medicines) ? p.medicines : defaultsFor(p?.condition);
}

// Suggestions for the doctor's "add medicine" box
export const COMMON_MEDICINES = [...new Set(Object.values(BY_CONDITION).flat().map(([name]) => name).concat(['Paracetamol', 'Ramipril', 'Losartan', 'Rosuvastatin', 'Omeprazole', 'Montelukast', 'Cetirizine', 'Vitamin B12']))].sort();

export const DOSE_TIMES = ['Morning', 'After breakfast', 'Before breakfast', 'After lunch', 'After dinner', 'At night', 'Twice a day', 'Three times a day', 'Empty stomach', 'When needed', 'Weekly'];

// Real stock photos (Wikimedia Commons, credits in public/medicines/CREDITS.md) used when the doctor
// hasn't uploaded a photo of the patient's own strip or box
const STOCK_PHOTOS = {
  "Atorvastatin": "/medicines/atorvastatin.webp",
  "Clopidogrel": "/medicines/clopidogrel.webp",
  "Metoprolol": "/medicines/metoprolol.webp",
  "Pantoprazole": "/medicines/pantoprazole.webp",
  "Amlodipine": "/medicines/amlodipine.webp",
  "Aspirin": "/medicines/aspirin.webp",
  "Bisoprolol": "/medicines/bisoprolol.webp",
  "Calcium": "/medicines/calcium.webp",
  "Calcium carbonate": "/medicines/calcium-carbonate.webp",
  "DHA": "/medicines/dha.webp",
  "Folic acid": "/medicines/folic-acid.webp",
  "Glimepiride": "/medicines/glimepiride.webp",
  "Hydrochlorothiazide": "/medicines/hydrochlorothiazide.webp",
  "Inositol": "/medicines/inositol.webp",
  "Insulin glargine": "/medicines/insulin-glargine.webp",
  "Iron": "/medicines/iron.webp",
  "Levothyroxine": "/medicines/levothyroxine.webp",
  "Metformin": "/medicines/metformin.webp",
  "Salbutamol inhaler": "/medicines/salbutamol-inhaler.webp",
  "Spironolactone": "/medicines/spironolactone.webp",
  "Tiotropium inhaler": "/medicines/tiotropium-inhaler.webp",
  "Vitamin D3": "/medicines/vitamin-d3.webp",
};
const stockKey = Object.fromEntries(Object.keys(STOCK_PHOTOS).map((k) => [k.toLowerCase(), STOCK_PHOTOS[k]]));
export const stockPhoto = (name) => stockKey[String(name || '').trim().toLowerCase()] || null;
// The photo to show for a medicine: the doctor's upload, else a stock photo, else none
export const medPhoto = (m) => m?.photo || stockPhoto(m?.name);
