export type EmployeePortalData = {
  email: string;
  profile: { name: string; position: string; office: string; grade: string } | null;
  competencies: { name: string; category: string; target: string; gap: number | null; training: string }[];
  reviews: { name: string; rating: string; date: string; training: string }[];
  sessions: {
    id: number; title: string; date: string; time: string; venue: string;
    attended: boolean; certificate: boolean; rsvp: "Pending" | "Going" | "Unable"; pre: string; post: string; evaluation: string;
  }[];
};
