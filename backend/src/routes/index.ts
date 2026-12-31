import AuthRoutes from "./auth.routes.js";
import BuddyRoutes from "./buddy.routes.js";
import CoachRoutes from "./coach.routes.js";
import ExerciseRoutes from "./exercise.routes.js";
import FeedbackRoutes from "./feedback.routes.js";
import GalleryRoutes from "./gallery.routes.js";
import LogRoutes from "./log.routes.js";
import NutritionRoutes from "./nutrition.routes.js";
import PlanRoutes from "./plan.routes.js";
import PostRoutes from "./post.routes.js";
import PushRoutes from "./push.routes.js";
import SettingRoutes from "./setting.routes.js";
import UploadRoutes from "./upload.route.js";
import UserRoutes from "./user.routes.js";
import WorkoutRoutes from "./workout.routes.js";
import WorkoutSessionRoutes from "./workout-session.routes.js";

const groupRoutes = [
  UserRoutes,
  AuthRoutes,
  PlanRoutes,
  PostRoutes,
  WorkoutRoutes,
  ExerciseRoutes,
  LogRoutes,
  FeedbackRoutes,
  SettingRoutes,
  UploadRoutes,
  GalleryRoutes,
  CoachRoutes,
  BuddyRoutes,
  PushRoutes,
  WorkoutSessionRoutes,
  NutritionRoutes,
] as const;

export default groupRoutes;
