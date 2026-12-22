export type Training = {
  id: number;
  title: string;
  date: string;
  venue: string;
  time: string;
  status: "Approved" | "Pending" | "Draft";
  participants: number;
  profileId?: number;
  nomineeAssessmentIds?: number[];
};
