import type { operations } from './generated.js';
export type FeedbackDetail =
  operations['get_api_v1_feedback_id']['responses'][200]['content']['application/json']['data'];
export type FeedbackPage =
  operations['get_api_v1_feedback']['responses'][200]['content']['application/json']['data'];
export type Feedback = FeedbackDetail['record'];
export type FeedbackStatus = Feedback['status'];
export type FeedbackCategory = Feedback['category'];
export type FeedbackEvent = FeedbackDetail['events'][number];
