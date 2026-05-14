export interface Tip {
  heading: string;
  body: string;
}

export interface Question {
  id: string;
  question: string;
  topic: string;
  subject: string;
  tips: Tip[];
}
