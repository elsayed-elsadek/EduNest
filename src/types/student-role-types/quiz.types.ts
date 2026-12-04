
export interface Quiz {
  id: string;
  title: string;
  durationMinutes: number;
  description: string | null;
  status: string;
  submissions: number;
  averageScore: number;
  totalPoints: number;
  questionCount?: number;
}

export interface Question {
  id: string;
  text: string;
  points: number;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
}

export interface Answer {
  questionId: string;
  selectedAnswer: string;
}

export interface StudentDetails {
  id: string;
  studentId: string;
  studentName: string;
  score: number;
  totalPoints: number;
  status: string;
}

export interface QuizSubmissionResponse {
  message: string;
  'Student details': StudentDetails;
}

export interface ReviewAnswerItem {
  questionId: string;
  text: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: string;
  selectedAnswer: string;
}

export interface MyAnswersResponse {
  Review: ReviewAnswerItem[];
  message: string;
}

export interface StudentAnswerItem {
  questionId: string;
  selectedAnswer: string;
}

export interface StudentAnswersResponse {
  Answers?: StudentAnswerItem[];
  answers?: StudentAnswerItem[];
  Score?: string;
}
