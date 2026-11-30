export type ProductType = "book" | "course" | "exam" | "merchandise" | "medal";

export type ProductStatus = "draft" | "published" | "hidden" | "archived";

export type OrderStatus =
  | "cart"
  | "payment_pending"
  | "paid"
  | "processing"
  | "shipped"
  | "completed"
  | "payment_expired"
  | "cancelled";

export type AdminOrderFilterStatus = "all" | "pending" | "paid" | "processing" | "shipped" | "completed" | "payment_expired" | "cancelled";

// AdminOrderQueue names a derived bucket that spans more than one
// orders.status value (or a different column entirely), so it cannot live in
// AdminOrderFilterStatus alongside real statuses:
// - "ready_to_ship": status IN ('paid','processing') with a physical item.
// - "shipment_failed": a courier failure — orders.shipment_status, not
//   orders.status; a dead parcel can still read "shipped".
// - "in_transit": status 'shipped' whose courier status is not a failure.
export type AdminOrderQueue = "ready_to_ship" | "shipment_failed" | "in_transit";

export interface School {
  id: string;
  name: string;
  code?: string;
  npsn?: string;
  school_types?: string[];
  alamat?: string;
  provinsi_id?: string | null;
  kota_id?: string | null;
  status?: string;
  student_count?: number;
  created_at?: string;
  updated_at?: string;
}

// SchoolOption is the bounded picker/hydration shape returned by school search endpoints.
export interface SchoolOption {
  id: string;
  name: string;
  code: string;
  npsn?: string | null;
  school_types?: string[];
  alamat?: string | null;
  status?: string;
  provinsi_id?: string | null;
  kota_id?: string | null;
  kota_name?: string | null;
  provinsi_name?: string | null;
}

export interface AdminSchoolInput {
  name: string;
  code: string;
  npsn?: string;
  school_types?: string[];
  alamat?: string;
  provinsi_id?: string;
  kota_id?: string;
}

export interface AdminSchoolUpdateInput {
  name?: string;
  code?: string;
  npsn?: string;
  school_types?: string[];
  alamat?: string;
  provinsi_id?: string;
  kota_id?: string;
}

export interface AdminStudent {
  id: string;
  name: string;
  /** Nullable: some accounts have no username on file. */
  username?: string | null;
  jenjang: string;
  email?: string;
  status: string;
  grade?: number;
  provinsi_id?: string;
  kota_id?: string;
  kecamatan_id?: string;
  kode_pos?: string;
  /** Linked school; absent when the registrant has no school on file. */
  school_name?: string | null;
  /** What a self-registering user typed when their school wasn't listed. */
  unlisted_school_name?: string | null;
  created_at: string;
}

export interface CrossSchoolStudent extends AdminStudent {
  school_id: string | null;
  school_name: string | null;
}

export interface StudentRegistrationInput {
  name: string;
  jenjang: string;
  email?: string;
  dob?: string;
  gender?: string;
  grade?: number;
  alamat_domisili?: string;
  target_exam?: string;
  provinsi_id?: string;
  kota_id?: string;
  kecamatan_id?: string;
  kode_pos?: string;
  password?: string;
  unlisted_school_name?: string;
}

export interface StudentRegistrationResult extends AdminStudent {
  /** Registration always generates one, unlike an arbitrary existing account. */
  username: string;
  temp_password?: string;
}

export interface StudentCredentials {
  username: string;
  temp_password: string;
}

export interface User {
  id: string;
  email?: string;
  username?: string;
  name?: string;
  role?: string;
  school_id?: string;
  unlisted_school_name?: string | null;
  auth_provider?: "password" | "google";
  status?: string;
  otp_enabled?: boolean;
  password_temporary?: boolean;
  /** Only for the affiliator role: standing in each program. */
  affiliator_programs?: AffiliatorProgramStates;
  phone?: string;
  nis?: string;
  grade?: number;
  target_exam?: string;
  alamat_domisili?: string;
  dob?: string;
  gender?: string;
  jenjang?: string | null;
  provinsi_id?: string | null;
  kota_id?: string | null;
  kecamatan_id?: string | null;
  kode_pos?: string | null;
  photo_url?: string;
  avatar_index?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface LoginResponse {
  access_token?: string;
  refresh_token?: string;
  user?: User;
  otp_required?: boolean;
  pending_token?: string;
}

export interface ProductSpec {
  key: string;
  label: string;
  value: string;
}

// A checkout agreement row for a product. id stays stable across edits so a
// past order's agreement_snapshot can still reference which checkbox it was.
export interface ProductAgreementCheckbox {
  id: string;
  title: string;
  body: string;
}

export interface ProductRelation {
  id: string;
  title: string;
}

export interface Product {
  id: string;
  type: ProductType;
  name: string;
  description?: string;
  price: number;
  stock?: number;
  /** Absent/false means unlimited for exam products; physical types are always limited. */
  stock_limited?: boolean;
  status?: ProductStatus;
  weight_grams?: number;
  image_url?: string;
  specs?: ProductSpec[];
  agreement_checkboxes?: ProductAgreementCheckbox[];
  available_from?: string | null;
  available_until?: string | null;
  course_ids?: string[];
  exam_ids?: string[];
  relations?: ProductRelation[];
  grouping_id?: string | null;
  grouping_order?: number;
  stages?: EventStage[] | null;
  grade_min?: number | null;
  grade_max?: number | null;
  /** Exam products inside an event only. */
  phase?: EditionPhase;
  multi_event?: boolean;
  sold_count?: number;
  rating_avg?: number;
  rating_count?: number;
  created_at?: string;
  updated_at?: string;
}

export interface ProductReview {
  id: string;
  rating: number;
  comment: string;
  reviewer: string;
  created_at: string;
}

export interface ProductReviewSummary {
  avg: number;
  count: number;
  /** Index 0 = 1 star ... 4 = 5 stars. */
  distribution: number[];
}

export interface ProductReviewsResponse {
  summary: ProductReviewSummary;
  reviews: ProductReview[];
  total: number;
}

export interface MyProductReview {
  can_review: boolean;
  review: null | {
    id: string;
    rating: number;
    comment: string;
    status: "published" | "hidden";
    created_at: string;
    updated_at: string;
  };
}

export type EventStage = "SD" | "SMP" | "SMA";
export type EditionPhase = "open" | "live" | "closed" | "done";
export type ProductGroupingStatus = "draft" | "published";

export interface ProductGrouping {
  id: string;
  name: string;
  kind?: "event" | "etalase";
  description?: string;
  status: ProductGroupingStatus;
  display_order: number;
  created_at?: string;
  updated_at?: string;
}

export type EventScope = "national" | "international";
export type EventTone = "brand" | "ember" | "teal" | "gold" | "sky" | "berry" | "navy";
export type EventIllustration = "math" | "science" | "language" | "coding" | "trophy";
export type EventLocale = "id" | "en";

export interface EventNarrative {
  full_name: string;
  tagline: string;
  levels_label: string;
  story: string[];
  rounds: string[];
  categories: { name: string; detail: string }[];
  facts: { label: string; value: string }[];
}

export interface EventScheduleItem {
  id?: string;
  label: string;
  label_en: string | null;
  starts_on: string;
  ends_on: string | null;
}

export interface EventMilestone {
  label: string;
  starts_on: string;
  ends_on: string | null;
  state: "done" | "ongoing" | "upcoming";
}

/** An event: the admin view of a product grouping. */
export interface AdminProductGrouping extends ProductGrouping {
  slug: string;
  short_name: string | null;
  scope: EventScope | null;
  subjects: string[] | null;
  tone: EventTone;
  illustration: EventIllustration;
  logo_key: string | null;
  official_url: string | null;
  content: Partial<Record<EventLocale, Partial<EventNarrative>>> | null;
  is_visible: boolean;
  participant_prefix: string | null;
  logo_url?: string | null;
  edition_count?: number;
  open_edition_count?: number;
  next_milestone?: EventMilestone | null;
}

export interface AdminEtalase extends ProductGrouping {
  product_count: number;
  covers: string[];
}

export interface ProductGroupingDetail extends AdminProductGrouping {
  products: Product[];
  schedule: EventScheduleItem[] | null;
  en_complete: boolean;
}

export interface AdminCreateProductGroupingInput {
  name: string;
  kind?: "event" | "etalase";
  description?: string;
  short_name?: string;
}

export interface AdminUpdateProductGroupingInput {
  name?: string;
  description?: string;
  status?: ProductGroupingStatus;
  short_name?: string;
  scope?: EventScope | "";
  subjects?: string[];
  tone?: EventTone;
  illustration?: EventIllustration;
  logo_key?: string;
  official_url?: string;
  content?: Partial<Record<EventLocale, EventNarrative>>;
  is_visible?: boolean;
  participant_prefix?: string;
  schedule?: EventScheduleItem[];
}

export interface AdminUpdateProductLevelInput {
  stages: EventStage[];
  grade_min: number | null;
  grade_max: number | null;
}

export interface AdminCreateProductInput {
  type: ProductType;
  name: string;
  description?: string;
  price: number;
  stock?: number | null;
  weight_grams?: number;
  image_url?: string;
  specs?: ProductSpec[];
  agreement_checkboxes?: ProductAgreementCheckbox[];
  available_from?: string | null;
  available_until?: string | null;
  course_ids?: string[];
  exam_ids?: string[];
}

export interface AdminUpdateProductInput {
  name?: string;
  description?: string;
  price?: number;
  stock?: number | null;
  status?: ProductStatus;
  weight_grams?: number;
  image_url?: string;
  specs?: ProductSpec[];
  agreement_checkboxes?: ProductAgreementCheckbox[];
  available_from?: string | null;
  available_until?: string | null;
  stages?: EventStage[];
  grade_min?: number | null;
  grade_max?: number | null;
}

export type AdminUpdateProductRelationsInput =
  | { exam_ids: string[]; course_ids?: never }
  | { course_ids: string[]; exam_ids?: never };

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  product_type: string;
  name: string;
  unit_price: number;
  qty: number;
  jumlah: number;
  weight_grams?: number;
  fulfilled_at?: string;
  created_at?: string;
}

export interface CourierRate {
  courier: string;
  service: string;
  estimated_days: number;
  price: number;
}

export interface OrderShipmentEvent {
  id: string;
  order_id: string;
  status: string;
  courier_waybill_id?: string | null;
  courier_driver_name?: string | null;
  occurred_at: string;
  created_at: string;
}

export interface Order {
  id: string;
  student_id: string;
  /** Only the cart mint response carries it; true when a checkout referral code could still bind this student. */
  affiliate_code_eligible?: boolean;
  /** Resolved server-side (FR-33/FR-35); fallback text when the student row is missing. */
  student_name?: string;
  student_school?: string;
  student_grade?: number | null;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  shipping_cost: number;
  total: number;
  promo_code_id?: string;
  shipping_address?: Record<string, string> | null;
  selected_courier?: string;
  selected_service?: string;
  is_estimate?: boolean;
  tracking_number?: string;
  shipped_at?: string;
  biteship_order_id?: string | null;
  shipment_status?: string | null;
  waybill_source?: "biteship" | "manual" | null;
  courier_code?: string | null;
  courier_service_code?: string | null;
  shipment_events?: OrderShipmentEvent[];
  gateway_ref?: string;
  payment_method?: string;
  payment_proof_url?: string | null;
  payment_expires_at?: string | null;
  paid_at?: string;
  invoice_url?: string;
  checked_out_at?: string;
  completed_at?: string;
  cancelled_at?: string;
  cancellation_reason?: string;
  created_at?: string;
  updated_at?: string;
  items?: OrderItem[];
}

export interface Course {
  id: string;
  title: string;
  level?: string;
  subject?: string;
  instructor_name?: string;
  created_at?: string;
  updated_at?: string;
}

export interface CourseSection {
  id: string;
  course_id: string;
  title: string;
  position?: number;
  lessons?: Lesson[];
  created_at?: string;
}

export interface Lesson {
  id: string;
  section_id: string;
  title: string;
  video_url?: string;
  duration_seconds?: number;
  position?: number;
  completed?: boolean;
  created_at?: string;
}

export interface AdminCourseDetail extends Course {
  section_count?: number;
  lesson_count?: number;
}

export interface AdminCreateCourseInput {
  title: string;
  level?: string;
  subject?: string;
  instructor_name?: string;
}

export interface AdminUpdateCourseInput {
  title?: string;
  level?: string;
  subject?: string;
  instructor_name?: string;
}

export interface AdminCreateSectionInput {
  title: string;
}

export interface AdminUpdateSectionInput {
  title: string;
}

export interface AdminCreateLessonInput {
  title: string;
  video_url?: string;
  duration?: number;
}

export interface AdminUpdateLessonInput {
  title?: string;
  video_url?: string;
  duration?: number;
}

export interface AdminReorderSectionsInput {
  section_ids: string[];
}

export interface AdminReorderLessonsInput {
  lesson_ids: string[];
}

export interface CourseSession {
  id: string;
  student_id: string;
  course_id: string;
  order_id?: string;
  status?: string;
  source?: string;
  enrolled_at?: string;
  revoked_at?: string;
  completed_lessons?: Record<string, string>;
}

export interface PromoCode {
  id: string;
  code: string;
  discount_percent?: number;
  discount_amount?: number;
  min_order_amount?: number;
  max_discount_amount?: number;
  max_uses?: number | null;
  used_count: number;
  expires_at?: string | null;
  created_at?: string;
  /** FR-13: shown to authenticated students via GET /promo-codes/active when true. */
  is_public?: boolean;
  /** Listed only on the affiliator dashboard; hidden from the student listing. */
  affiliator_only?: boolean;
  /** False once an admin switches the code off; the API then refuses it like an unknown code. Absent means active. */
  is_active?: boolean;
  /** Set on a Mitra voucher: who it is for (empty means every Mitra) and what max_uses counts. */
  partner?: PartnerVoucherInfo;
}

/** The partner_voucher object of the promo admin API. */
export interface PartnerVoucherInput {
  enabled: boolean;
  ids?: string[];
  quota_unit?: PartnerQuotaUnit;
  min_students?: number;
}

export interface AdminCreatePromoCodeInput {
  code: string;
  discount_percent?: number;
  discount_amount?: number;
  max_discount_amount?: number;
  min_order_amount?: number;
  max_uses?: number;
  expires_at?: string;
  is_public?: boolean;
  affiliator_only?: boolean;
  partner_voucher?: PartnerVoucherInput;
}

export interface AdminUpdatePromoCodeInput {
  max_uses?: number;
  expires_at?: string;
  is_public?: boolean;
  affiliator_only?: boolean;
  /** Left out, the code stays as it is. */
  is_active?: boolean;
  /** Left out, the Mitra voucher setting stays as it is. */
  partner_voucher?: PartnerVoucherInput;
}

// GET /promo-codes/active wire shape (FR-11) — deliberately omits id,
// used_count, and max_uses; see backend/internal/handler/order.go
// activePublicPromoDTO.
export interface ActivePromoCode {
  code: string;
  discount_percent: number | null;
  discount_amount: number | null;
  min_order_amount: number | null;
  max_discount_amount: number | null;
  expires_at: string | null;
}

export interface RevenueByTypeItem {
  total: number;
  count: number;
}

export interface AdminRevenue {
  total: number;
  product_revenue: number;
  shipping_total: number;
  discount_total: number;
  order_count: number;
  by_type: Record<string, RevenueByTypeItem>;
  top_products: TopProductWithRevenue[];
  from: string;
  to: string;
}

// No revenue field by design — the store dashboard renders TopProduct only, so
// money cannot leak into a page that is not revenue-scoped.
export interface TopProduct {
  product_id: string;
  name: string;
  product_type: string;
  qty_sold: number;
  order_count: number;
}

export interface TopProductWithRevenue extends TopProduct {
  product_revenue: number;
}

export interface OrderBucketCounts {
  needs_confirm: number;
  ready_to_ship: number;
  shipment_failed: number;
  in_transit: number;
  shipped: number;
  completed: number;
  payment_expired: number;
  cancelled: number;
  created_this_month: number;
  completed_this_month: number;
  total: number;
}

export type AdminOrderSort = "order_at" | "paid_at" | "item_qty";
export type AdminOrderSortDirection = "asc" | "desc";

export interface OrderSummary {
  buckets: OrderBucketCounts;
  couriers: string[];
  top_products: TopProduct[];
}

export interface AdminOrderQuery {
  status: AdminOrderFilterStatus;
  // Mutually exclusive with status: a queue is its own filter dimension, not
  // another status value to combine with one.
  queue?: AdminOrderQueue;
  type?: ProductType;
  courier?: string;
  sort?: AdminOrderSort;
  dir?: AdminOrderSortDirection;
  limit?: 20 | 50 | 100;
  q?: string;
  from?: string;
  to?: string;
}

export interface PromoValidation {
  code: string;
  discount: number;
  final_total: number;
}

export interface CheckoutResult {
  snap_token: string;
  gateway_ref?: string;
  payment_url?: string;
  payment_expires_at?: string;
  // free is true when a zero-total order was settled without the payment gateway.
  free?: boolean;
}

export interface DashboardCourseSummary {
  id: string;
  title: string;
  progress: number;
  total_lessons: number;
  done_lessons: number;
  cover?: string;
}

export interface DashboardPendingOrder {
  id: string;
  product?: string;
  amount: number;
}

export interface DashboardStudySummary {
  visited_lectures: number;
  total_lectures: number;
  enrolled_courses_count: number;
  completed_courses: number;
  total_minutes: number;
}

export interface DashboardLeaderboardEntry {
  rank: number;
  name: string;
  points: number;
  is_me?: boolean;
}

export interface ExamProgressEntry {
  label: string;
  completed: number;
  in_progress: number;
}

export interface PopularLessonEntry {
  title: string;
  topics: number;
  students: number;
  duration: string;
  progress: number;
}

export interface DashboardRanking {
  position: number | null;
  points: number | null;
  leaderboard: DashboardLeaderboardEntry[];
}

export interface Dashboard {
  greeting?: string;
  enrolled_courses: DashboardCourseSummary[];
  pending_order?: DashboardPendingOrder;
  study_summary: DashboardStudySummary;
  ranking: DashboardRanking;
  exam_progress: ExamProgressEntry[];
  popular_lessons: PopularLessonEntry[];
}

export type AdminAccountRole = "super_admin" | "admin_store" | "admin_exam" | "admin_school";

export type AdminAccountStatus = "active" | "deactivated";

export interface AdminAccount {
  id: string;
  name: string;
  email?: string | null;
  role: AdminAccountRole;
  status: AdminAccountStatus;
  school_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminCreateAccountInput {
  email: string;
  name: string;
  role: AdminAccountRole;
  password: string;
  school_id?: string;
}

export interface AuditLogEntry {
  id: number;
  actor_id?: string | null;
  actor_name?: string | null;
  actor_email?: string | null;
  target_type: string;
  target_id: string;
  action: string;
  metadata?: Record<string, unknown> | null;
  created_at: string;
}

export interface AuditLogPage {
  data: AuditLogEntry[];
  total: number;
  page: number;
  per_page: number;
}

export type SystemConfig = Record<string, string>;

export type QuestionFormat = "mcq" | "multi_answer" | "short" | "fill_blank" | "essay" | "multi_blank" | "true_false";

export type SectionType = "listening" | "reading" | "writing";

export interface Test {
  shared_material_html?: string | null;
  instructions_html?: string | null;
  id: string;
  title: string;
  subject: string;
  topic: string;
  duration_minutes: number;
  audio_url?: string | null;
  audio_play_limit?: number | null;
  section_type?: string | null;
  question_count?: number;
  exam_count?: number;
  created_at?: string;
}

export interface Question {
  material_html?: string | null;
  id: string;
  format: QuestionFormat;
  body: string;
  correct_answer?: string | null;
  explanation?: string | null;
  difficulty?: string | null;
  image_url?: string | null;
  audio_url?: string | null;
  sort_order: number;
  point_correct: number;
  point_wrong: number;
  topic_id?: string | null;
  topic?: string | null;
  /** Server-assigned, monotonic, read-only. */
  question_number?: number;
  /** question-level set; `short` / `fill_blank` only. */
  accepted_answers?: string[];
  /** `true_false` only; admin payloads only. */
  statements?: { index: number; body: string; is_true: boolean; points?: number }[];
}

export interface ExamTopic {
  id: string;
  name: string;
  subject: string;
  question_count?: number;
  created_at?: string;
}

export interface BankQuestionListItem {
  question: Question;
  options: QuestionOption[];
  attached_count: number;
  blanks?: { index: number; correct_answer: string; accepted_answers?: string[]; points?: number }[];
  /** Wrapper-level, like `blanks` — the server emits it on BankQuestionListItem, never on Question. */
  in_live_exam?: boolean;
}

export interface BankQuestionListResponse {
  data: BankQuestionListItem[];
  next_cursor?: string;
  total?: number;
}

export interface QuestionOption {
  question_id: string;
  key: string;
  text: string;
  image_url?: string | null;
  is_correct: boolean;
  sort_order: number;
  /** Per-item worth when selected correctly; absent = question's point_correct. */
  points?: number;
}

export interface QuestionWithOptions {
  question: Question;
  options: QuestionOption[];
  blanks?: { index: number; correct_answer: string; accepted_answers?: string[]; points?: number }[];
}

export interface TestDetail {
  test: Test;
  questions: QuestionWithOptions[];
}

export interface AdminCreateTestInput {
  shared_material_html?: string | null;
  instructions_html?: string | null;
  title: string;
  subject: string;
  topic: string;
  duration_minutes: number;
  audio_url?: string;
  audio_play_limit?: number;
  section_type?: string;
}

export interface AdminUpdateTestInput {
  shared_material_html?: string | null;
  instructions_html?: string | null;
  title?: string;
  subject?: string;
  topic?: string;
  duration_minutes?: number;
  /** null clears the field server-side; an absent key preserves it. */
  audio_url?: string | null;
  audio_play_limit?: number | null;
  section_type?: string | null;
}

export interface AdminQuestionOptionInput {
  key: string;
  text: string;
  image_url?: string;
  is_correct: boolean;
  sort_order: number;
  /** Per-item worth when selected correctly; absent = question's point_correct. */
  points?: number;
}

export interface AdminQuestionInput {
  material_html?: string | null;
  format: QuestionFormat;
  body: string;
  difficulty?: string;
  explanation?: string;
  image_url?: string;
  audio_url?: string;
  correct_answer?: string;
  options?: AdminQuestionOptionInput[];
  blanks?: { index: number; correct_answer: string; accepted_answers?: string[]; points?: number }[];
  point_correct?: number;
  point_wrong?: number;
  topic_id?: string;
  accepted_answers?: string[];
  statements?: { index: number; body: string; is_true: boolean; points?: number }[];
}

export interface AdminQuestionImportResultRow {
  row_number: number;
  status: "inserted" | "error";
  question_id?: string;
  error?: string;
}

export interface AdminQuestionImportResponse {
  inserted: number;
  rows: AdminQuestionImportResultRow[];
}

export interface AdminAttachQuestionsInput {
  question_ids: string[];
}

export interface AdminReorderQuestionsInput {
  question_ids: string[];
}

export interface TestListResponse {
  data: Test[];
  next_cursor?: string;
}

export interface QuestionListResponse {
  data: QuestionWithOptions[];
  next_cursor?: string;
}

export interface Exam {
  format_version?: number;
  navigation_policy?: "free" | "sequential";
  id: string;
  title: string;
  is_free?: boolean;
  scheduled_at?: string | null;
  scheduled_end_at?: string | null;
  requires_checkin?: boolean;
  allow_leaderboard?: boolean;
  cdn_bundle?: boolean;
  bundle_url?: string | null;
  bundle_generated_at?: string | null;
  check_in_window_minutes?: number | null;
  grace_window_minutes?: number | null;
  max_attempts?: number | null;
  timer_mode?: string;
  duration_minutes?: number | null;
  randomize?: boolean;
  result_config?: string;
  result_release_at?: string | null;
  certificate_enabled?: boolean;
  card_enabled?: boolean;
  card_notes?: string[];
  certificate_template?: string;
  certificate_background_key?: string | null;
  certificate_layout?: CertificateLayout | null;
  certificate_design_updated_at?: string | null;
  status?: string;
  mode?: string;
  created_at?: string;
  // end_screen_image_url/end_screen_promo_text are the single admin-configured
  // post-submit image/promo block (FR-38/FR-39) — no templating, one of each.
  end_screen_image_url?: string | null;
  end_screen_promo_text?: string | null;
  whatsapp_group_url?: string | null;
  additional_rules_note?: string | null;
  additional_rules_url?: string | null;
}

export interface ExamListItem extends Exam {
  has_published_product?: boolean;
  // optional: ExamDetail extends this, and the detail endpoint never sends it
  registration_count?: number;
  section_count?: number;
  question_count?: number;
  session_count?: number;
  sections_duration_minutes?: number | null;
}

export interface ExamTestEntry {
  question_presentation?: "one_per_page" | "all_on_page";
  id: string;
  exam_id: string;
  test_id: string;
  sort_order: number;
  test: {
    id: string;
    title: string;
    subject: string;
    topic?: string | null;
    duration_minutes?: number | null;
    question_count: number;
    has_shared_material?: boolean;
  };
  material_question_positions?: number[];
}

export interface ExamDetail extends ExamListItem {
  tests: ExamTestEntry[];
  has_sessions?: boolean;
}

export type ExamResultConfig = "hidden" | "score_only" | "score_pembahasan";

export interface CreateExamPayload {
  navigation_policy?: "free" | "sequential";
  title: string;
  scheduled_at?: string | null;
  scheduled_end_at?: string | null;
  timer_mode?: string;
  duration_minutes?: number | null;
  is_free?: boolean;
  requires_checkin?: boolean;
  allow_leaderboard?: boolean;
  randomize?: boolean;
  mode?: string;
  result_config?: ExamResultConfig;
  result_release_at?: string | null;
  check_in_window_minutes?: number | null;
  grace_window_minutes?: number | null;
  max_attempts?: number | null;
  card_notes?: string[];
  whatsapp_group_url?: string | null;
  additional_rules_note?: string | null;
  additional_rules_url?: string | null;
}

export interface UpdateExamPayload {
  navigation_policy?: "free" | "sequential";
  title?: string;
  scheduled_at?: string | null;
  scheduled_end_at?: string | null;
  timer_mode?: string;
  duration_minutes?: number | null;
  is_free?: boolean;
  requires_checkin?: boolean;
  allow_leaderboard?: boolean;
  randomize?: boolean;
  mode?: string;
  result_config?: ExamResultConfig;
  result_release_at?: string | null;
  check_in_window_minutes?: number | null;
  grace_window_minutes?: number | null;
  max_attempts?: number | null;
  end_screen_image_url?: string | null;
  end_screen_promo_text?: string | null;
  card_notes?: string[];
  whatsapp_group_url?: string | null;
  additional_rules_note?: string | null;
  additional_rules_url?: string | null;
}

// ── Certificate design (admin editor, FR-17/18/25) ───────────────────────
// Mirrors service.Layout / service.LayoutField / service.CertificateDesignResponse
// in the backend (internal/service/certificate_layout.go, internal/service/exam.go).

export interface CertificateLayoutField {
  id: string;
  kind?: "text" | "image";
  name?: string;
  content?: string;
  x_mm: number;
  y_mm: number;
  w_mm: number;
  align: string;
  font?: string;
  weight?: string;
  italic?: boolean;
  size_pt?: number;
  color?: string;
  visible: boolean;
  h_mm?: number;
  asset_key?: string | null;
}

export interface CertificateLayout {
  page: { width_mm: number; height_mm: number };
  background: { kind: string; ref: string };
  fields: CertificateLayoutField[];
  signature_key?: string | null;
}

export interface CertificateDesign {
  template: string;
  background_key: string | null;
  background_url: string | null;
  signature_url: string | null;
  layout: CertificateLayout;
  presets?: CertificatePreset[];
  asset_urls?: Record<string, string>;
}

export interface CertificatePreset {
  template: string;
  background_url: string;
  layout: CertificateLayout;
}

export interface CertificateDesignInput {
  template: string;
  background_key: string | null;
  layout: CertificateLayout;
  // FE-serialized self-contained HTML with {{token}} placeholders (async
  // redesign 2026-08-02), produced by POSTing layout to
  // /web-api/certificate-template — the worker substitutes verified DB
  // values into it at generation time. Empty only means "not yet computed
  // for this save", never a deliberate clear.
  template_html?: string;
}

// ── Session engine types (FR26) ──────────────────────────────────────────
// These mirror the backend ExamSession / ExamSessionAnswer / SessionViolationLog
// models but strip is_correct/correct_answer fields the server keeps private.

export interface SessionQuestionOption {
  key: string;
  text: string;
  image_url?: string | null;
  sort_order: number;
}

export interface SessionQuestion {
  material_html?: string | null;
  id: string;
  test_id: string;
  format: QuestionFormat;
  body: string;
  explanation?: string | null;
  difficulty?: string | null;
  image_url?: string | null;
  audio_url?: string | null;
  sort_order: number;
  options: SessionQuestionOption[];
  blanks?: number[];
  /** `true_false` only — bodies in index order, never truth values. */
  statements?: { index: number; body: string }[];
}

export interface SessionTest {
  extended_until?: string | null;
  shared_material_html?: string | null;
  instructions_html?: string | null;
  question_presentation?: "one_per_page" | "all_on_page";
  id: string;
  title: string;
  subject: string;
  questions: SessionQuestion[];
  section_type?: string | null;
  duration_minutes?: number | null;
  audio_url?: string | null;
  audio_play_limit?: number | null;
  status?: string;
  remaining_seconds?: number;
}

export interface SessionStartPayload {
  format_version?: number;
  navigation_policy?: "free" | "sequential";
  session_id: string;
  remaining_seconds: number;
  timer_mode: string;
  duration_minutes?: number | null;
  tests: SessionTest[];
  mode?: string;
  active_test_id?: string | null;
}

export interface SessionAnswer {
  question_id: string;
  answer?: string | null;
  flagged_for_review?: boolean;
}

export interface SessionState extends SessionStartPayload {
  registration_id: string;
  status: string;
  started_at: string;
  submitted_at?: string | null;
  extended_until?: string | null;
  last_saved_at?: string | null;
  answers: SessionAnswer[];
  /** Last server-persisted question index (FR-35/FR-36). Never read from browser storage. */
  current_position?: number | null;
}

export interface SessionAnswerInput {
  question_id: string;
  answer: string;
  flagged_for_review?: boolean;
}

export interface SaveAnswersRequest {
  answers: SessionAnswerInput[];
  current_position?: number | null;
}

export interface SubmitResult {
  submitted: boolean;
  score?: number | null;
  total?: number;
}

export interface CheckInResult {
  checked_in: boolean;
  checked_in_at: string;
}

// ── Session monitor types (Slice 7) ────────────────────────────────────────

export interface AdvanceSectionResult {
  format_version?: number;
  navigation_policy?: "free" | "sequential";
  mode?: string;
  active_test_id?: string | null;
  completed: boolean;
  tests: SessionTest[];
}

export type SessionMonitorStatus =
  | "registered"
  | "checked_in"
  | "in_progress"
  | "overdue"
  | "submitted";

export interface SessionMonitorRow {
  registration_id: string;
  student_id: string;
  student_name: string;
  school_name: string | null;
  status: SessionMonitorStatus;
  answers_saved: number;
  total_questions: number;
  checked_in_at: string | null;
  last_saved_at: string | null;
  violation_count: number;
  session_id: string | null;
  admin_submitted: boolean;
  extended_until: string | null;
  active_section_test_id?: string | null;
  active_section_title?: string | null;
  active_section_started_at?: string | null;
  active_section_duration_minutes?: number | null;
  active_section_extended_until?: string | null;
  active_section_remaining_seconds?: number;
}

export interface SessionMonitorExam {
  id: string;
  title: string;
  scheduled_at: string | null;
  duration_minutes: number | null;
  grace_window_minutes: number | null;
  status: string;
}

export interface ViolationRecent {
  session_id: string;
  student_name: string;
  count: number;
  latest_type: string;
  latest_occurred_at: string;
}

export interface SessionMonitorResponse {
  exam: SessionMonitorExam;
  rows: SessionMonitorRow[];
  violations_recent: ViolationRecent[];
}

export interface ExamMonitorAvailable {
  id: string;
  title: string;
  scheduled_at: string | null;
  scheduled_end_at: string | null;
  state: "live" | "ended";
  total_registered: number;
  active_count: number;
  not_started_count: number;
}

export interface SessionViolationLog {
  id: string;
  session_id: string;
  student_id: string;
  violation_type: string;
  occurred_at: string;
}

export interface RegistrationListItem {
  id: string;
  student_id: string;
  exam_id: string;
  token: string;
  card_key: string | null;
  checked_in_at: string | null;
  attempts_used: number;
  status: string;
  created_at: string;
  exam_title: string;
  scheduled_at: string | null;
  scheduled_end_at: string | null;
  is_free: boolean;
  requires_checkin: boolean;
  check_in_window_minutes: number | null;
  duration_minutes: number | null;
  session_id: string | null;
  max_attempts: number | null;
  navigation_policy: "free" | "sequential";
  timer_mode: "overall" | "per_test";
  section_count: number;
  question_count: number;
  sections_duration_minutes: number | null;
  competition_result: StudentCompetitionResult | null;
}

export interface StudentCompetitionResult {
  score: number;
  rank: number | null;
  award: string | null;
  certificate_url: string | null;
  published_at: string;
}

export interface CompetitionResult {
  id: string;
  exam_id: string;
  source_key: string | null;
  row_count: number;
  published_at: string | null;
  updated_at: string;
}

export interface CompetitionRowError {
  line: number;
  participant_no: string;
  reason: string;
}

export interface CompetitionResultPreview {
  matched: number;
  errors: CompetitionRowError[];
  result_exists: boolean;
  result_published: boolean;
}

export interface CompetitionResultRow {
  registration_id: string;
  student_name: string;
  participant_no: string;
  score: number;
  rank: number | null;
  award: string | null;
  certificate_url: string | null;
}

export interface ExamPreviewSection {
  test_id: string;
  title: string;
  duration_minutes: number;
  question_count: number;
  question_presentation: "one_per_page" | "all_on_page";
}

export interface RegistrationExam {
  id: string;
  title: string;
  scheduled_at: string | null;
  scheduled_end_at: string | null;
  requires_checkin: boolean;
  check_in_window_minutes: number | null;
  timer_mode: "overall" | "per_test";
  navigation_policy: "free" | "sequential";
  max_attempts: number | null;
  duration_minutes: number | null;
  result_config: string;
  exam_number?: number | null;
  card_enabled: boolean;
  card_notes: string[];
  section_count: number;
  question_count: number;
  sections_duration_minutes: number | null;
  sections: ExamPreviewSection[];
  whatsapp_group_url?: string | null;
  additional_rules_note?: string | null;
  additional_rules_url?: string | null;
}

export interface RegistrationDetail {
  id: string;
  student_id: string;
  exam_id: string;
  token: string;
  card_key: string | null;
  checked_in_at: string | null;
  attempts_used: number;
  status: string;
  created_at: string;
  participant_number: number | null;
  participant_no: string;
  subject: string;
  platform: string;
  footer_note: string;
  tenant_name: string;
  contact: {
    phone: string;
    email: string;
    help_url: string;
    social_handle: string;
  };
  exam: RegistrationExam;
}

// ── Result & grading types (Slice 5) ─────────────────────────────────────

export interface ResultTopicRow {
  test_id: string;
  title: string;
  subject: string;
  topic: string;
  section_type?: string | null;
  earned: number;
  max: number;
}

export interface ResultPembahasanItem {
  question_id: string;
  test_id?: string;
  test_title?: string;
  body: string;
  format: QuestionFormat;
  your_answer?: string | null;
  correct_answer?: string | null;
  is_correct?: boolean | null;
  explanation?: string | null;
}

interface SessionResultCounts {
  score: number;
  correct_count: number;
  wrong_count: number;
  empty_count: number;
  rank: number;
}

// EndScreenFields carries the FR-38/FR-39 post-submit content — present on
// every gate state (like certificate_url) since it's shown regardless of
// result-visibility config; absent when the exam has none configured.
interface EndScreenFields {
  end_screen_image_url?: string | null;
  end_screen_promo_text?: string | null;
}

export type SessionResult =
  | ({ state: "hidden"; certificate_url?: string | null } & EndScreenFields)
  | ({ state: "grading"; certificate_url?: string | null } & EndScreenFields)
  | ({ state: "locked"; result_release_at: string; certificate_url?: string | null } & EndScreenFields)
  | ({ state: "result"; result_config: "score_only" } & SessionResultCounts & { certificate_url?: string | null } & EndScreenFields)
  | ({
      state: "result";
      result_config: "score_pembahasan";
      breakdown: ResultTopicRow[];
      pembahasan: ResultPembahasanItem[];
    } & SessionResultCounts & { certificate_url?: string | null } & EndScreenFields);

export interface GradingSessionItem {
  session_id: string;
  student_id: string;
  student_name: string;
  submitted_at?: string | null;
  ungraded_essay_count: number;
}

export interface GradingEssayItem {
  question_id: string;
  body: string;
  answer?: string | null;
  point_correct: number;
  score?: number | null;
  grader_comment?: string | null;
  graded_at?: string | null;
}

export interface ExamLeaderboardEntry {
  rank: number;
  session_id: string;
  student_id: string;
  student_name: string;
  score: number;
}

// ExamRosterEntry is one row of the admin participant roster (FR-32,
// GET /admin/exams/:id/registrations). participant_number/participant_no are
// empty/absent for registrations predating the FR-24 backfill.
export interface ExamRosterEntry {
  registration_id: string;
  student_id: string;
  student_name: string;
  student_username?: string | null;
  participant_number?: number | null;
  participant_no: string;
  status: string;
  checked_in_at?: string | null;
  // token is the exam check-in credential (FR-47/FR-48, NFR-S7) — masked by
  // default in the roster UI and revealed only via an explicit per-row toggle.
  token: string;
  // Already sent by the backend (ExamRosterEntry.SchoolName/SchoolProvinsi/
  // SchoolKota) but unused by the UI until the registrant diversity feature's
  // "Asal sekolah" column.
  school_name?: string | null;
  school_provinsi?: string | null;
  school_kota?: string | null;
}

export interface ScoreBucket {
  label: string;
  count: number;
}

export interface ExamAnalytics {
  average_score: number;
  completion_rate: number;
  distribution: ScoreBucket[];
}

// ── Province/city/district reference types (Task 5/17) ──────────────────────

export interface Province {
  id: string;
  name: string;
}

export interface City {
  id: string;
  province_id: string;
  name: string;
}

export interface District {
  id: string;
  city_id: string;
  name: string;
}

// ── Admin Results (FR-SCHOOL-08) ───────────────────────────────────────────

export interface AdminResultRow {
  session_id: string;
  student_name: string;
  school_name?: string | null;
  username?: string | null;
  score: number;
  submitted_at: string;
}

export interface AdminResultDetail {
  session_id: string;
  student_name: string;
  username?: string | null;
  score: number;
  submitted_at: string;
  result_config: string;
  correct_count: number;
  wrong_count: number;
  empty_count: number;
  breakdown?: ResultTopicRow[];
  pembahasan?: ResultPembahasanItem[];
}

// ── Admin Results workspace (Issue 124, super_admin and admin_exam) ────────────────

export interface ResultsWorkspaceSummary {
  total_registered: number;
  completed_participants: number;
  completion_rate: number;
  average_score: number;
  max_possible_score: number;
  distribution: ScoreBucket[];
  violation_attempts: number;
  violation_events: number;
}

export interface ResultsWorkspaceRow {
  registration_id: string;
  student_id: string;
  student_name: string;
  username?: string | null;
  school_id?: string | null;
  school_name?: string | null;
  rank?: number | null;
  score?: number | null;
  attempts_count: number;
  latest_session_id?: string | null;
  latest_attempt_number?: number | null;
  latest_submitted_at?: string | null;
  latest_violations: number;
}

export interface ResultsWorkspaceResponse {
  summary: ResultsWorkspaceSummary;
  data: ResultsWorkspaceRow[];
  next_cursor: string;
}

export interface ResultsWorkspaceAttempt {
  session_id: string;
  attempt_number: number;
  status: string;
  submitted_at?: string | null;
  score?: number | null;
  violations: number;
  result_available: boolean;
  is_latest: boolean;
}

// Generic job row from the backend job table. Mirrors service.JobResponse.
// Terminal statuses observed in worker/student_bulk.go: "succeeded" and "failed".
export interface JobStatus {
  id: string;
  type: string;
  status: "queued" | "running" | "succeeded" | "failed" | string;
  progress: number;
  result_url: string | null;
  error: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderTrackingEntry {
  status: string;
  note?: string;
  occurred_at: string;
  driver_name?: string;
}

export interface OrderTracking {
  waybill: string;
  courier: string;
  service: string;
  status: string;
  // "courier" when the carrier's own scan log answered, "local" when it did
  // not and this fell back to the events our webhook recorded.
  source: "courier" | "local";
  history: OrderTrackingEntry[];
}

// prev is absent (not zero) when the previous window had no data — see
// makeKPI in admin_dashboard.go. Callers must presence-check before reading it.
export interface DashboardKPI {
  value: number;
  prev?: number;
}

// date is an RFC3339 offset string anchored to Asia/Jakarta (e.g.
// "2026-07-03T00:00:00+07:00"), not a bare "YYYY-MM-DD" — SeriesPoint.Date
// is a time.Time in dashboard_series.go, not a date-only column.
export interface DashboardSeriesPoint {
  date: string;
  revenue: number;
  order_count: number;
  revenue_digital: number;
  revenue_physical: number;
  new_students: number;
  exam_students: number;
  buying_students: number;
}

export interface DashboardTopProduct {
  product_id: string;
  name: string;
  product_type: string;
  is_physical: boolean;
  qty_sold: number;
  product_revenue: number;
}

// scheduled_at is likewise an RFC3339 offset string (time.Time re-anchored to
// Asia/Jakarta in dashboard_counts.go), and id is a uuid.UUID, which
// encoding/json marshals as its canonical dashed string form.
export interface DashboardUpcomingExam {
  id: string;
  title: string;
  scheduled_at: string;
  registrant_count: number;
}

// AdminDashboard mirrors service.DashboardResponse (admin_dashboard.go). The
// Go `kpi` field is a map[string]KPI, but AdminDashboard (service code) only
// ever populates these five keys, so this fixed shape matches what the
// handler actually emits today.
export interface AdminDashboard {
  period: { from: string; to: string; bucket: "day" | "week" };
  kpi: {
    revenue: DashboardKPI;
    order_count: DashboardKPI;
    new_students: DashboardKPI;
    schools: DashboardKPI;
    students_total: DashboardKPI;
    revenue_digital: DashboardKPI;
    revenue_physical: DashboardKPI;
  };
  series: DashboardSeriesPoint[];
  attention: {
    needs_confirm: number;
    ready_to_ship: number;
    shipment_failed: number;
    active_sessions: number;
    essays_to_grade: number;
    essays_exam_id: string | null;
  };
  top_products: DashboardTopProduct[];
  upcoming_exams: DashboardUpcomingExam[];
}

export interface ExamDashboardViolation {
  session_id: string;
  exam_id: string;
  exam_title: string;
  student_name: string;
  violation_type: string;
  occurred_at: string;
}

export interface ExamDashboard {
  active_sessions: number;
  upcoming_exams: DashboardUpcomingExam[];
  counts: { questions: number; tests: number; exams: number; courses: number };
  recent_violations: ExamDashboardViolation[];
}

export interface SchoolDashboardResult {
  session_id: string;
  student_name: string;
  exam_title: string;
  // null while a submitted session isn't graded yet — render blank, never 0.
  score: number | null;
  submitted_at: string;
}

export interface SchoolDashboardBulkOrder {
  id: string;
  status: string;
  total: number;
  participant_count: number;
  placed_at: string;
}

export interface SchoolDashboard {
  counts: { students: number; new_students_month: number };
  orderable_exam_count: number;
  latest_bulk_order: SchoolDashboardBulkOrder | null;
  recent_results: SchoolDashboardResult[];
}

export type UnitSalesProductType = "book" | "merchandise" | "medal" | "course" | "exam";

export interface UnitSalesFigures {
  paid_orders: number;
  refund_orders: number;
  paid_units: number;
  refund_units: number;
  net_units: number;
}

export interface UnitSalesProduct extends UnitSalesFigures {
  product_id: string;
  name: string;
}

export interface UnitSalesType extends UnitSalesFigures {
  type: UnitSalesProductType;
  products: UnitSalesProduct[];
}

export interface UnitSalesResponse {
  from: string | null;
  to: string | null;
  types: UnitSalesType[];
}

// Affiliate program (docs/specs/affiliate-program.md). Field names mirror the
// Go handler/service JSON tags exactly; Go pointers without omitempty are
// null, with omitempty are absent.

export interface AffiliateValidation {
  valid: boolean;
  affiliator_name: string;
  cookie_days?: number;
}

export interface AffiliateLevelProgress {
  quarter: string;
  net_revenue: number;
  next_level?: string;
  rise_threshold?: number;
  hold_threshold?: number;
}

export interface AffiliateProfile {
  code: string;
  referral_link: string;
  level: string;
  status: string;
  /** False while the admin has switched the affiliate program off: the portal is read-only. */
  program_enabled: boolean;
  rejection_reason?: string;
  warn_quarters: number;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_holder: string | null;
  terms_version: string;
  terms_accepted_at: string;
  level_progress: AffiliateLevelProgress | null;
}

export interface AffiliateBinding {
  binding_id: string;
  // First name + initials of the remaining words (BR-PRV-02) — no email, phone
  // or address ever arrives on this payload.
  name: string;
  registered_at: string;
  status: string;
  source: string;
  started_at: string;
  expires_at: string | null;
  total_spend: number;
}

export interface AffiliateBindingPage {
  data: AffiliateBinding[];
  page: number;
  per_page: number;
  total: number;
}

export interface AffiliateCommission {
  /** First name + initials (BR-PRV-02) for an affiliator; the full name when an admin reads it. */
  student_name?: string;
  product_name?: string;
  id: string;
  affiliator_id: string;
  student_id: string;
  order_id: string;
  order_item_id: string;
  product_type: string;
  quantity?: number;
  base_amount: number;
  commission_type: AffiliateCommissionRuleType;
  commission_value: number;
  level_snapshot: string;
  amount: number;
  status: string;
  wait_until: string | null;
  paid_at: string | null;
  received_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface AffiliateCommissionPage {
  data: AffiliateCommission[];
  page: number;
  per_page: number;
  total: number;
}

export interface AffiliateLedgerEntry {
  /** Set for commission and refund entries; the note only reaches the web for adjustments. */
  student_name?: string | null;
  product_name?: string | null;
  id: string;
  affiliator_id: string;
  entry_type: string;
  amount: number;
  commission_id: string | null;
  payout_id: string | null;
  adjustment_id: string | null;
  note: string | null;
  actor_id: string | null;
  created_at: string;
}

export interface AffiliateLedgerPage {
  data: AffiliateLedgerEntry[];
  saldo: number;
  page: number;
  per_page: number;
  total: number;
}

export interface AffiliateStats {
  registrations: number;
  registrations_by_source: Record<string, number>;
  total_students: number;
  active_bindings: number;
  new_students: number;
  commission_earned: number;
}

export interface AffiliatePayout {
  id: string;
  affiliator_id: string;
  amount: number;
  status: string;
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  proof_url: string | null;
  reject_reason: string | null;
  processed_by: string | null;
  processed_at: string | null;
  requested_at: string;
  created_at: string;
  updated_at: string;
}

export interface AffiliatePayoutPage {
  data: AffiliatePayout[];
  saldo: number;
  min_payout: number;
  payout_day_of_month?: number;
  page: number;
  per_page: number;
  total: number;
}

export interface AffiliateAdjustment {
  id: string;
  affiliator_id: string;
  category: string;
  amount: number;
  reason: string;
  approval_status: string | null;
  approver_id: string | null;
  approved_at: string | null;
  created_by: string;
  created_at: string;
  applied: boolean;
}

export interface AffiliateAdjustmentPage {
  data: AffiliateAdjustment[];
  page: number;
  per_page: number;
  total: number;
}

// Affiliate admin (super_admin) — mirrors the admin handler/service JSON.

export interface AffiliatorPrograms {
  /** Absent means a plain Affiliator account. */
  affiliate?: boolean;
  /** Present for a Mitra account. */
  partner?: { school_ids: string[] };
}

export interface AffiliateAdminRow {
  id: string;
  code: string;
  programs?: AffiliatorPrograms;
  status: string;
  rejection_reason: string | null;
  level: string;
  warn_quarters: number;
  terms_version: string;
  bank_name: string | null;
  bank_account_number: string | null;
  bank_account_holder: string | null;
  created_at: string;
  name: string;
  email: string | null;
  phone: string | null;
}

export interface AffiliateAdminListPage {
  data: AffiliateAdminRow[];
  page: number;
  per_page: number;
  total: number;
}

export interface AffiliateAdminDetail {
  affiliate: Omit<AffiliateAdminRow, "name" | "email" | "phone">;
  name: string;
  email: string | null;
  bindings: { active: number; ended: number; data: AffiliateBinding[] };
  commissions: { counts: Record<string, number>; total_amount: number };
  saldo: number;
}

export interface AffiliateAdminPayout extends AffiliatePayout {
  affiliator_name: string;
  affiliator_code: string;
}

export interface AffiliateAdminPayoutPage {
  data: AffiliateAdminPayout[];
  total: number;
  page?: number;
  per_page?: number;
}

/** Required settings are null until an admin sets them; the program has no built-in defaults. */
export interface AffiliateSettings {
  id: number;
  cookie_days: number | null;
  binding_months: number | null;
  min_extend_amount: number;
  digital_wait_days: number | null;
  physical_wait_days: number | null;
  min_payout: number | null;
  payout_day_of_month: number | null;
  launch_date: string | null;
  eval_day: number | null;
  updated_at: string;
}

export type AffiliateCommissionRuleType = "percent" | "fixed";

export interface AffiliateCommissionRule {
  type: AffiliateCommissionRuleType;
  value: number;
}

export interface AffiliateLevelSettings {
  level: string;
  commission_rule: Record<string, AffiliateCommissionRule> | null;
  binding_months: number | null;
  digital_wait_days: number | null;
  physical_wait_days: number | null;
  min_payout: number | null;
  payout_day_of_month: number | null;
  rise_threshold: number | null;
  hold_threshold: number | null;
}

export interface AffiliateSettingsView {
  settings: AffiliateSettings;
  levels: AffiliateLevelSettings[];
  program_enabled: boolean;
  /** True while no level has a commission rule: switching on creates no commission. */
  commission_unset: boolean;
  /** Required settings still empty; the program cannot be switched on until this is empty. */
  missing: string[];
}

export type AffiliateSettingsInput = Omit<AffiliateSettings, "id" | "updated_at"> & {
  levels: AffiliateLevelSettings[];
};

export interface AffiliateProductOverride {
  product_id: string;
  product_name?: string;
  product_type?: string;
  type: AffiliateCommissionRuleType;
  value: number;
  updated_at: string;
}

export interface AffiliateReportRow {
  affiliator_id: string;
  affiliator_code: string;
  affiliator_name: string;
  level: string;
  students_new: number;
  net_revenue: number;
  commissions: Record<string, number>;
}

export interface AffiliateReportSummary {
  data: AffiliateReportRow[];
  totals: AffiliateReportRow;
  total: number;
  page?: number;
  per_page?: number;
}

export interface AffiliateLiabilityReport {
  by_status: Record<string, number>;
  payout_liability: number;
}

export interface AffiliateJobResult {
  scope: string;
  [key: string]: unknown;
}

export interface AffiliateOverrideProduct {
  id: string;
  name: string;
  type: string;
  override_type: AffiliateCommissionRuleType | null;
  override_value: number | null;
}

export interface AffiliateReportOrder extends AffiliateCommission {
  affiliator_name: string;
  affiliator_code: string;
}

export interface AffiliatePromo {
  id: string;
  code: string;
  discount_percent: number | null;
  discount_amount: number | null;
  min_order_amount: number | null;
  max_discount_amount: number | null;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
}

export interface AffiliateCreateInput {
  name: string;
  email: string;
  phone: string;
  password?: string;
  /** "affiliate" and/or "partner"; empty means "affiliate". */
  programs?: ("affiliate" | "partner")[];
}

export interface AffiliateCreated {
  id: string;
  name: string;
  email: string;
  phone: string;
  code: string;
  temp_password: string;
}

export interface AffiliateBulkResult {
  row: number;
  email: string;
  created?: AffiliateCreated;
  error?: string;
}

// Program membership (Affiliator and Mitra) of an affiliator account.

export type ProgramState = "not_enrolled" | "pending" | "rejected" | "active";

export interface AffiliatorProgramStates {
  affiliate: ProgramState;
  partner: ProgramState;
  /** False for a suspended account: readable in every program, not writable. */
  account_active: boolean;
  rejection_reason?: string;
  partner_school_ids?: string[];
}

// Mitra (partner) program — mirrors the handler/service JSON.

export interface PartnerStudent {
  id: string;
  name: string;
  username: string | null;
  school_name: string | null;
  grade: number | null;
  jenjang: string;
  status: string;
  /** False until the student replaces the temporary password. */
  activated: boolean;
  registered_by_me: boolean;
  created_at: string;
  /** The subset of a requested product_ids filter this student already owns. */
  owned_product_ids?: string[];
}

export interface PartnerStudentPage {
  data: PartnerStudent[];
  next_cursor: string;
  /** "no_schools" when the list is empty because nothing is assigned yet. */
  hint?: string;
}

export interface PartnerStudentRegistration {
  id: string;
  name: string;
  username: string;
  temp_password?: string;
}

export interface PartnerCredentials {
  username: string;
  temp_password: string;
}

export interface PartnerProduct {
  id: string;
  type: "exam" | "course";
  name: string;
  price: number;
  grouping_id?: string | null;
}

export type PartnerQuotaUnit = "order" | "student";

export interface PartnerVoucherInfo {
  ids: string[];
  quota_unit: PartnerQuotaUnit;
  min_students?: number;
}

export interface PartnerVoucher {
  id: string;
  code: string;
  discount_percent: number | null;
  discount_amount: number | null;
  max_discount_amount: number | null;
  min_order_amount: number | null;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  partner?: PartnerVoucherInfo;
}

export interface PartnerReportRow {
  order_id: string;
  created_at: string;
  status: string;
  partner_id: string;
  partner_name: string;
  products: string;
  seats: number;
  students: string;
  student_list: string[];
  promo_code: string;
  subtotal: number;
  discount: number;
  total: number;
}

export interface PartnerReportPage {
  data: PartnerReportRow[] | null;
  page: number;
  per_page: number;
  total: number;
  summary: { orders: number; paid_orders: number; seats: number; paid_total: number; paid_discount: number };
}

export interface PartnerSchoolPage {
  data: PartnerSchool[];
  page: number;
  per_page: number;
  total: number;
}

export interface PartnerStudentPageNumbered {
  data: PartnerStudent[];
  page: number;
  per_page: number;
  total: number;
  hint?: string;
}

export interface PartnerSchool {
  id: string;
  name: string;
  code: string;
  npsn: string | null;
  status: string;
}

export interface PartnerOrderStudent {
  id: string;
  name: string;
  school_name: string | null;
}

export interface PartnerOrderItemPreview {
  product_id: string;
  name: string;
  unit_price: number;
  net_new_count: number;
  excluded?: { student_id: string; name: string; reason: string }[];
}

export interface PartnerOrderPreview {
  items: PartnerOrderItemPreview[];
  students: PartnerOrderStudent[];
  subtotal: number;
  discount: number;
  total: number;
  promo_code?: string;
}

export interface PartnerOrder {
  id: string;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  total: number;
  created_at: string;
  items: { product_id: string; name: string; qty: number; unit_price: number }[];
  students?: PartnerOrderStudent[];
  promo_code?: string;
}

export interface PartnerOrderPage {
  data: PartnerOrder[];
  page: number;
  per_page: number;
  total: number;
}

export interface PartnerDashboard {
  students_registered: number;
  orders_paid: number;
  orders_unpaid: number;
  vouchers_available: number;
  products_open: number;
}

export interface PartnerMe {
  states: AffiliatorProgramStates;
  program_enabled: boolean;
}

export type PartnerAccessScope = "none" | "all" | "selected";

export interface PartnerAccess {
  scope: PartnerAccessScope;
  ids: string[];
}

export interface PublicEdition {
  product_id: string;
  exam_ids: string[];
  title: string;
  stages: string[];
  grade_min: number | null;
  grade_max: number | null;
  price: number;
  image_url: string;
  phase: "open" | "live";
  scheduled_at: string | null;
  scheduled_end_at: string | null;
  available_until: string | null;
}

export interface PublicMilestone {
  label: string;
  starts_on: string;
  ends_on: string | null;
  state: string;
}

export interface PublicEvent {
  slug: string;
  name: string;
  short_name: string | null;
  scope: string | null;
  subjects: string[];
  tone: string;
  illustration: string;
  logo_url: string;
  official_url: string | null;
  full_name: string;
  tagline: string;
  levels_label: string;
  story: string[];
  rounds: string[];
  categories: { name: string; detail: string }[];
  facts: { label: string; value: string }[];
  schedule: PublicMilestone[];
  open_editions: PublicEdition[];
}

export interface TestimonialLocaleContent {
  quote: string;
  achievements: string[];
}

export interface AdminTestimonial {
  id: string;
  name: string;
  role_label: string;
  photo_key: string | null;
  content: { id?: TestimonialLocaleContent; en?: TestimonialLocaleContent };
  has_consent: boolean;
  consent_note: string | null;
  consent_by: string | null;
  consent_by_name: string | null;
  consent_at: string | null;
  is_visible: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface AdminTestimonialInput {
  name?: string;
  role_label?: string;
  photo_key?: string | null;
  content?: AdminTestimonial["content"];
  has_consent?: boolean;
  consent_note?: string | null;
  is_visible?: boolean;
  sort_order?: number;
}
