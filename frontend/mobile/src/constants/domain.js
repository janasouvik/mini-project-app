export const BREAKDOWN_CATEGORIES = [
  { value: 'engine_problem', label: 'Engine Problem' },
  { value: 'battery_failure', label: 'Battery Failure' },
  { value: 'flat_tyre', label: 'Flat Tyre' },
  { value: 'brake_problem', label: 'Brake Problem' },
  { value: 'fuel_issue', label: 'Fuel Issue' },
  { value: 'electrical_problem', label: 'Electrical Problem' },
  { value: 'overheating', label: 'Overheating' },
  { value: 'accident_assistance', label: 'Accident Assistance' },
  { value: 'other', label: 'Other Mechanical Issue' },
];

export const VEHICLE_TYPES = [
  { value: 'two_wheeler', label: 'Two Wheeler' },
  { value: 'car', label: 'Car / Sedan / Hatch' },
  { value: 'suv', label: 'SUV' },
  { value: 'van', label: 'Van' },
  { value: 'truck', label: 'Truck / Commercial' },
  { value: 'ev', label: 'Electric Vehicle (EV)' },
];

export const SERVICE_TYPES = [
  { value: 'roadside_repair', label: 'Roadside Repair' },
  { value: 'towing', label: 'Towing' },
  { value: 'battery_jump', label: 'Battery Jumpstart' },
  { value: 'tyre_change', label: 'Tyre Change' },
  { value: 'diagnostics', label: 'Diagnostics' },
];

export const FUEL_TYPES = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'electric', label: 'Electric' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'cng', label: 'CNG' },
  { value: 'lpg', label: 'LPG' },
];

export const REQUEST_STATUS_META = {
  pending: { label: 'Pending', tone: 'warning' },
  accepted: { label: 'Accepted', tone: 'info' },
  rejected: { label: 'Rejected', tone: 'danger' },
  en_route: { label: 'Mechanic En Route', tone: 'info' },
  arrived: { label: 'Arrived', tone: 'info' },
  in_progress: { label: 'In Progress', tone: 'info' },
  completed: { label: 'Completed', tone: 'success' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export function getCategoryLabel(value) {
  return BREAKDOWN_CATEGORIES.find((c) => c.value === value)?.label || value;
}

export function getVehicleTypeLabel(value) {
  return VEHICLE_TYPES.find((v) => v.value === value)?.label || value;
}
