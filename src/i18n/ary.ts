import type { statuses } from "../modules/merchants/errors";

export const ary = {
  brand: "ديما",
  title: "ديما | كارط الوفاء ديال محلك",
  description: "خلي الكليان ديالك يجمعو النقط ويرجعو عندك على قبل الهدية.",
  home: "رجع للّولة",
  hero: ["وجد كارط الوفاء", "ديال محلك"],
  intro: "كل مرة كيرجع عندك الكليان، كيجمع نقطة. وملي يكمل النقط، كيفرح بالهدية اللي ختاريتي ليه.",
  advantages: [
    ["بلا ورقة", "الكارط كتبقى فتيليفون الكليان."],
    ["بلا تطبيق", "ما خاص الكليان يحمّل والو."],
    ["الهدية من اختيارك", "نتا اللي كتختار شنو تعطيه."],
  ],
  signIn: "دخل لحسابك",
  signUp: "حل حساب جديد",
  signOut: "خرج من الحساب",
  hasAccount: "عندك حساب؟",
  noAccount: "ما عندكش حساب؟",
  email: "الإيميل ديالك",
  emailInfo: "غادي نصيفطو ليك كود فالإيميل باش نتأكدو بلي نتا هو.",
  emailError: "كتب الإيميل ديالك مزيان.",
  send: "صيفط ليا الكود",
  sent: "صيفطنا الكود ل",
  code: "الكود اللي جاك فالإيميل",
  password: "ختار كلمة السر ديالك",
  passwordInfo: "دير كلمة سر طويلة وصعيبة، فيها على الأقل 15 حرف.",
  passwordError: "هاد الكلمة ما نافعاش. جرّب كلمة سر أطول وما تكونش مستعملة.",
  resent: "صيفطنا ليك كود جديد.",
  codeTitle: "شوف الإيميل ديالك",
  verify: "أكد الكود",
  resend: "عاود صيفط ليا الكود",
  change: "بدّل الإيميل",
  codeError: "الكود ماشي هو هادا. عاود جرّب.",
  codeExpired: "سالاو الدقايق ديال هاد الكود. طلب كود جديد.",
  unavailable: "ما قدرناش نكملو دابا. عاود جرّب من بعد.",
  authUnavailable: "ما قدرناش ندخلوك. تأكد من الإيميل ديالك وعاود جرّب.",
  many: "جرّبتي بزاف. تسنّى شوية وعاود جرّب.",
  merchants: "المحلات ديالك",
  choose: "ختار المحل اللي بغيتي تدخل ليه.",
  empty: "ما عندك حتى محل دابا.",
  pilotInfo: "باش تزيد محل، تواصل مع فريق ديما باش يفعّلو ليك الحساب ديال التجربة.",
  merchantName: "شنو سميت المحل ديالك؟",
  nameError: "كتب سمية المحل فـ 80 حرف ولا قل.",
  create: "زيد المحل ديالي",
  role: "الدور ديالك",
  roles: { STAFF: "خدّام فالمحل", OWNER: "مول المحل" },
  slug: "الكود ديال المحل",
  timezone: "التوقيت ديال المحل",
  morocco: "غادي نستعملو توقيت المغرب.",
  back: "رجع",
  more: "شوف محلات خرين",
  loading: "تسنّى شوية…",
  retry: "عاود جرّب",
  notFound: "ما لقيناش هاد الصفحة",
  errors: {
    UNAUTHENTICATED: "خاصك تدخل لحسابك من جديد.",
    PILOT_REQUIRED: "الحساب ديالك مازال ما تفعّلش باش تزيد محل.",
    INVALID_INPUT: "شوف واش كتبتي المعلومات مزيان.",
    SLUG_TAKEN: "هاد الكود مستعمل. جرّب كود آخر.",
    INVALID_ORIGIN: "رجع للموقع ديال ديما وعاود جرّب.",
    NOT_FOUND: "ما لقيناش هاد المحل.",
    FORBIDDEN: "ما عندكش الحق تدير هاد العملية.",
    UNEXPECTED: "وقع شي مشكل. عاود جرّب من بعد.",
  } satisfies Record<keyof typeof statuses, string>,
  points: ["ما بقات حتى نقطة", "نقطة وحدة", "جوج نقط", "نقاط", "نقطة"],
} as const;

export function apiMessage(code: unknown): string {
  return typeof code === "string" && Object.hasOwn(ary.errors, code)
    ? ary.errors[code as keyof typeof ary.errors] : ary.errors.UNEXPECTED;
}

export function clerkMessage(code?: string): string {
  switch (code) {
    case "form_password_pwned":
    case "form_password_length_too_short":
    case "form_password_validation_failed": return ary.passwordError;
    case "form_identifier_not_found":
    case "form_identifier_exists": return ary.authUnavailable;
    case "form_param_format_invalid": return ary.emailError;
    case "form_code_incorrect":
    case "verification_failed": return ary.codeError;
    case "verification_expired": return ary.codeExpired;
    case "too_many_requests":
    case "verification_failed_too_many_attempts": return ary.many;
    default: return ary.unavailable;
  }
}
