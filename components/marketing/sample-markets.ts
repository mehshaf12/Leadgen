type RecordItem = { id: string; name: string; category: string; city: string; phone: string | null; website: boolean; initials: string };
type Sample = { label: string; territory: string; records: RecordItem[] };

export const SAMPLES: Sample[] = [
  {
    label: "Dentists in Lahore", territory: "Lahore",
    records: [
      { id: "d1", name: "Noor Dental Clinic", category: "Dental clinic", city: "Lahore", phone: "0300 1234567", website: true, initials: "ND" },
      { id: "d2", name: "Smile Studio Gulberg", category: "Dental clinic", city: "Lahore", phone: "0321 7654321", website: true, initials: "SS" },
      { id: "d3", name: "Shifa Dental Care", category: "Dental clinic", city: "Lahore", phone: null, website: false, initials: "SD" },
    ],
  },
  {
    label: "Restaurants in Islamabad", territory: "Islamabad",
    records: [
      { id: "r1", name: "Cedar Kitchen", category: "Restaurant", city: "Islamabad", phone: "051 1110001", website: true, initials: "CK" },
      { id: "r2", name: "The Terrace Table", category: "Restaurant", city: "Islamabad", phone: null, website: true, initials: "TT" },
      { id: "r3", name: "North Market Cafe", category: "Cafe", city: "Islamabad", phone: "051 1110003", website: false, initials: "NM" },
    ],
  },
  {
    label: "Salons in Karachi", territory: "Karachi",
    records: [
      { id: "s1", name: "Harbor Beauty Studio", category: "Beauty salon", city: "Karachi", phone: "021 1110001", website: true, initials: "HB" },
      { id: "s2", name: "The Studio Salon", category: "Salon", city: "Karachi", phone: "021 1110002", website: true, initials: "TS" },
      { id: "s3", name: "Velvet Hair Lounge", category: "Beauty salon", city: "Karachi", phone: null, website: false, initials: "VH" },
    ],
  },
];

