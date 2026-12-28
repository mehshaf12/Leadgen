const RAD = Math.PI / 180;
export type Market = [
  city: string,
  category: string,
  latitude: number,
  longitude: number,
];
export const cities: Market[] = [
  ["Lahore", "Dentists", 31.55, 74.35],
  ["London", "Design studios", 51.51, -0.13],
  ["Toronto", "Coffee shops", 43.65, -79.38],
  ["San Francisco", "Architects", 37.77, -122.42],
  ["Tokyo", "Hotels", 35.68, 139.69],
  ["Singapore", "Restaurants", 1.35, 103.82],
  ["Karachi", "Salons", 24.86, 67.01],
  ["Dubai", "Real estate agencies", 25.2, 55.27],
  ["Nairobi", "Pharmacies", -1.29, 36.82],
  ["Lagos", "Car dealers", 6.52, 3.38],
  ["Cape Town", "Travel agencies", -33.93, 18.42],
  ["São Paulo", "Gyms", -23.55, -46.63],
  ["New York", "Accountants", 40.71, -74.01],
  ["Mexico City", "Florists", 19.43, -99.13],
  ["Vancouver", "Cafés", 49.28, -123.12],
  ["Sydney", "Physiotherapists", -33.87, 151.21],
  ["Bangkok", "Bakeries", 13.76, 100.5],
  ["Islamabad", "Restaurants", 33.68, 73.05],
  ["Istanbul", "Hotels", 41.01, 28.98],
  ["Paris", "Bookstores", 48.86, 2.35],
  ["Berlin", "Consultants", 52.52, 13.4],
  ["Madrid", "Clinics", 40.42, -3.7],
  ["Cairo", "Auto shops", 30.04, 31.24],
  ["Jakarta", "Agencies", -6.21, 106.85],
  ["Seoul", "Retailers", 37.57, 126.98],
  ["Mumbai", "Jewellers", 19.08, 72.88],
  ["Stockholm", "Furniture stores", 59.33, 18.07],
  ["Honolulu", "Surf shops", 21.31, -157.86],
  ["Lima", "Caterers", -12.05, -77.04],
  ["Auckland", "Landscapers", -36.85, 174.76],
  ["Buenos Aires", "Law firms", -34.6, -58.38],
  ["Manila", "Opticians", 14.6, 120.98],
  ["Beijing", "Furniture stores", 39.9, 116.4],
  ["Tashkent", "Boutiques", 41.31, 69.28],
  ["Moscow", "Printers", 55.75, 37.62],
  ["Doha", "Clinics", 25.29, 51.53],
  ["Los Angeles", "Photographers", 34.05, -118.24],
  ["Denver", "Roofers", 39.74, -104.99],
  ["Dakar", "Restaurants", 14.72, -17.47],
  ["Reykjavík", "Tour operators", 64.15, -21.94],
  ["Lisbon", "Cafés", 38.72, -9.14],
  ["Rome", "Hotels", 41.9, 12.49],
  ["Athens", "Tour guides", 37.98, 23.73],
  ["Tehran", "Architects", 35.69, 51.39],
  ["Almaty", "Dentists", 43.24, 76.94],
  ["Delhi", "Travel agencies", 28.61, 77.21],
  ["Dhaka", "Design studios", 23.81, 90.41],
  ["Kathmandu", "Guest houses", 27.72, 85.32],
  ["Colombo", "Bakeries", 6.92, 79.86],
  ["Perth", "Landscapers", -31.95, 115.86],
  ["Accra", "Hotels", 5.56, -0.2],
  ["Addis Ababa", "Coffee shops", 9.03, 38.74],
  ["Casablanca", "Restaurants", 33.57, -7.59],
  ["Port Louis", "Resorts", -20.16, 57.5],
  ["Anchorage", "Car rentals", 61.22, -149.9],
  ["Chicago", "Accountants", 41.88, -87.63],
  ["Miami", "Real estate agencies", 25.76, -80.19],
  ["Bogotá", "Florists", 4.71, -74.07],
  ["Santiago", "Law firms", -33.45, -70.67],
  ["Papeete", "Cafés", -17.55, -149.56],
  ["Suva", "Hotels", -18.12, 178.44],
  ["Ulaanbaatar", "Travel agencies", 47.92, 106.92],
  ["Helsinki", "Consultants", 60.17, 24.94],
  ["Edmonton", "Roofers", 53.55, -113.49],
];
export const flights = [0, 18, 1, 12, 3, 4, 5, 6, 7, 8, 11, 2, 15, 17];
export function locate(lat: number, lng: number) {
  const up = lat * RAD,
    turn = lng * RAD;
  return [
    Math.cos(up) * Math.sin(turn),
    Math.sin(up),
    Math.cos(up) * Math.cos(turn),
  ];
}
export const xyz = cities.map((c) => locate(c[2], c[3]));

// Closest point on the globe to the camera axis, with a small angular
// buffer to avoid flickering on the boundary between nearby cities.
export function frontMarket(view: number[], current: number) {
  const dot = (a: number[], b: number[]) =>
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let best = -Infinity,
    city = current;
  for (let i = 0; i < xyz.length; i++) {
    const z = dot(view, xyz[i]);
    if (z > best) {
      best = z;
      city = i;
    }
  }
  if (city === current) return current;
  const distance = Math.sqrt(Math.max(0, 2 - 2 * dot(xyz[current], xyz[city])));
  return best - dot(view, xyz[current]) > Math.min(0.012, distance * 0.009)
    ? city
    : current;
}
