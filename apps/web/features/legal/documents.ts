import type { PublicLocale } from "@/lib/locales";

// User agreement and privacy policy. Every sentence is limited to what the
// website and app actually do.

type IsoDate = `${number}-${number}-${number}`;

type LegalPublication =
  | {
      status: "draft";
      operator: Record<PublicLocale, string | null>;
      effectiveDate: IsoDate | null;
      contactEmail: string;
    }
  | {
      status: "published";
      operator: Record<PublicLocale, string>;
      effectiveDate: IsoDate;
      contactEmail: string;
    };

// To publish: fill operator and effectiveDate, then set status to "published".
// The type refuses "published" while either field is still null.
export const LEGAL_PUBLICATION: LegalPublication = {
  status: "draft",
  operator: { zh: null, en: null },
  effectiveDate: null,
  contactEmail: "hello@zhipanda.com",
};

export const LEGAL_CONTACT_EMAIL = LEGAL_PUBLICATION.contactEmail;

const isDraft = LEGAL_PUBLICATION.status === "draft";

function formatEffectiveDate(locale: PublicLocale, date: IsoDate): string {
  const [year, month, day] = date.split("-").map(Number);
  if (locale === "zh") return `${year}年${month}月${day}日`;
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export const LEGAL_PLACEHOLDERS = {
  zh: {
    operator: LEGAL_PUBLICATION.operator.zh ?? "[运营方名称]",
    email: LEGAL_CONTACT_EMAIL,
    effectiveDate: LEGAL_PUBLICATION.effectiveDate ? formatEffectiveDate("zh", LEGAL_PUBLICATION.effectiveDate) : "[生效日期]",
  },
  en: {
    operator: LEGAL_PUBLICATION.operator.en ?? "[Operator name]",
    email: LEGAL_CONTACT_EMAIL,
    effectiveDate: LEGAL_PUBLICATION.effectiveDate ? formatEffectiveDate("en", LEGAL_PUBLICATION.effectiveDate) : "[Effective date]",
  },
} as const;

const draftBanner = {
  zh: {
    title: "这是草稿，尚未生效",
    body: "方括号中的运营方名称和生效日期尚未填写。填上之前，这份文本还没有生效。",
  },
  en: {
    title: "This is a draft and is not in effect",
    body: "The operator name and effective date in brackets are not filled in. This text is not in effect until they are.",
  },
} as const;

const draftWord = { zh: isDraft ? "草稿" : "", en: isDraft ? "draft " : "" } as const;

export type LegalKind = "terms" | "privacy";

export interface LegalSection {
  id: string;
  heading: string;
  paragraphs: string[];
  /** Operator decisions that are not yet how the product behaves. */
  pending?: string[];
}

export interface LegalDocument {
  kind: LegalKind;
  path: "/terms" | "/privacy";
  title: string;
  description: string;
  draftBanner: { title: string; body: string } | null;
  effective: string;
  sections: LegalSection[];
  relatedLabel: string;
  relatedPath: "/terms" | "/privacy";
}

export function legalDocument(locale: PublicLocale, kind: LegalKind): LegalDocument {
  return kind === "terms" ? terms[locale] : privacy[locale];
}

const terms: Record<PublicLocale, LegalDocument> = {
  zh: {
    kind: "terms",
    path: "/terms",
    title: "用户协议",
    description: `吱熊猫用户协议${draftWord.zh}。说明网站和 App 的账号、纠错，以及已发布的熊猫资料。`,
    draftBanner: isDraft ? draftBanner.zh : null,
    effective: `生效日期：${LEGAL_PLACEHOLDERS.zh.effectiveDate}`,
    relatedLabel: "隐私政策",
    relatedPath: "/privacy",
    sections: [
      {
        id: "parties",
        heading: "协议双方",
        paragraphs: [
          `这份协议是你与 ${LEGAL_PLACEHOLDERS.zh.operator} 之间，关于吱熊猫（ZhiPanda）的约定。吱熊猫包括网站 www.zhipanda.com 和吱熊猫 App。`,
          `联系邮箱是 ${LEGAL_PLACEHOLDERS.zh.email}。生效日期是 ${LEGAL_PLACEHOLDERS.zh.effectiveDate}。${isDraft ? "在这些空位填上、并且页面不再标为草稿之前，这份文本还没有生效。" : ""}`,
        ],
      },
      {
        id: "service",
        heading: "服务",
        paragraphs: [
          "吱熊猫提供已发布的熊猫资料：名字、家人、照片、生活过的地方和资料更新。也可以玩随机熊猫、猜熊猫和每日熊猫。",
          "不登录也可以阅读已发布的页面。登录之后，可以关注熊猫、记下见过、保存图鉴和游戏结果、建立合集、记下去过的地点、提交纠错，以及接收关注熊猫的通知。",
          "在 App 的登录页，登录即表示同意本协议和《隐私政策》。网站使用邮箱验证码登录，App 支持手机号验证码、邮箱验证码，以及在支持的 iOS 设备上使用 Apple 登录；它们创建的都是同一类账号，同样适用本协议和隐私政策。",
        ],
      },
      {
        id: "account",
        heading: "账号与登录",
        paragraphs: [
          "网站使用邮箱验证码登录；App 支持中国大陆手机号短信验证码、邮箱验证码，以及在支持的 iOS 设备上使用 Apple 登录（Sign in with Apple）。第一次使用某一种方式登录时会创建账号。邮箱和短信验证码由认证服务 Supabase Auth 生成；短信验证码经阿里云短信发出，吱熊猫的资料库不保存验证码本身。",
          "登录之后可以在 App 的「账号与数据」里把中国大陆手机号绑定到已有账号，两种方式都能登录同一个账号；至少还保留另一种登录方式时，可以解绑手机号。Apple 授权可以在 Apple ID 设置中取消关联。",
          "登录之后可以设置显示名。账号上还有一段简介栏位。",
          "导出数据或注销账号之前，需要先完成一次最近的本人验证：使用 Apple 登录的账号在支持的 iOS 设备上默认通过 Apple 再次验证（如已绑定邮箱也可改用邮箱验证码），有邮箱的账号使用邮箱验证码，仅绑定手机号的账号使用短信验证码。",
          "网站把登录状态放在浏览器的 Cookie 里。App 把登录状态放在设备的安全存储里。App 的网页预览没有这套安全存储，改用浏览器自己的存储。",
        ],
      },
      {
        id: "corrections",
        heading: "纠错",
        paragraphs: [
          "登录后可以指出一只熊猫资料里的错误，写下认为正确的内容，并给出来源的名称和链接或出处。提交后进入审核，不会因此直接改公开资料。",
          "请提交你认为属实、并且你有权提供的内容。不要把私密材料写进来源链接。当前的提交表单不上传文件。",
        ],
      },
      {
        id: "use",
        heading: "使用要求",
        paragraphs: [
          "请使用你自己的手机号、邮箱或 Apple ID。不要尝试登录别人的账号，也不要干扰网站或 App 的运行。",
          "照片的署名和许可显示在照片旁边。公开页面上的熊猫资料来自已发布的版本，会在发布新版本时更新。",
          "运营方可以把账号标记为停用。停用的账号不能继续使用。",
        ],
      },
      {
        id: "privacy-link",
        heading: "隐私",
        paragraphs: [
          "账号里保存什么、导出和注销时删掉什么、以及什么会留下，写在《隐私政策》里。",
        ],
      },
      {
        id: "changes",
        heading: "文本与联系",
        paragraphs: [
          "本页的文字就是当前文本。没有另外的渠道专门通知协议修改。文本改了，这一页会一起改。",
          `${LEGAL_PLACEHOLDERS.zh.operator}，${LEGAL_PLACEHOLDERS.zh.email}。`,
        ],
      },
    ],
  },
  en: {
    kind: "terms",
    path: "/terms",
    title: "Terms",
    description: `${isDraft ? "Draft terms" : "Terms"} for ZhiPanda. They describe accounts, corrections, and the published panda information on the website and app.`,
    draftBanner: isDraft ? draftBanner.en : null,
    effective: `Effective date: ${LEGAL_PLACEHOLDERS.en.effectiveDate}`,
    relatedLabel: "Privacy",
    relatedPath: "/privacy",
    sections: [
      {
        id: "parties",
        heading: "Who this is between",
        paragraphs: [
          `These terms are between you and ${LEGAL_PLACEHOLDERS.en.operator} for ZhiPanda (吱熊猫), the website at www.zhipanda.com and the ZhiPanda app.`,
          `The contact email is ${LEGAL_PLACEHOLDERS.en.email}. The effective date is ${LEGAL_PLACEHOLDERS.en.effectiveDate}.${isDraft ? " This text is not in effect until those blanks are filled in and the page is no longer marked as a draft." : ""}`,
        ],
      },
      {
        id: "service",
        heading: "The service",
        paragraphs: [
          "ZhiPanda publishes panda information: names, families, photographs, places lived, and updates. You can also play Random Panda, Guess Panda, and Daily Panda.",
          "Published pages can be read without an account. With an account you can follow pandas, mark a panda as seen, keep a panda book and game results, make collections, record visits, submit corrections, and receive notices about pandas you follow.",
          "On the app's sign-in screen, signing in means you agree to these terms and the Privacy policy. The website signs in with an email code. The app supports a phone SMS code, an email code, and Sign in with Apple on supported iOS devices. All of them create the same kind of account and are covered by these terms and the Privacy policy.",
        ],
      },
      {
        id: "account",
        heading: "Account and sign-in",
        paragraphs: [
          "The website signs in with a code sent to your email address. The app supports a mainland China mobile SMS code, an email code, and Sign in with Apple on supported iOS devices. The first time you sign in with a method, an account is created. Supabase Auth generates email and SMS codes; SMS codes are delivered through Aliyun SMS. ZhiPanda's database does not keep the code itself.",
          "In the app, under Account and data, you can bind a mainland China mobile number to an existing account so either method signs in to the same account, and you can unbind it while another sign-in method remains. You can unlink Sign in with Apple in your Apple ID settings.",
          "You can set a display name. The account also has a short introduction field.",
          "Before a data export or account deletion, you complete a recent verification: accounts using Sign in with Apple default to Apple re-authentication on supported iOS devices (with an email-code option if an email is attached), accounts with an email use an email code, and phone-only accounts use an SMS code.",
          "The website keeps the sign-in session in a browser cookie. The app keeps it in the device's secure storage. A web preview of the app has no secure storage and uses the browser's own storage instead.",
        ],
      },
      {
        id: "corrections",
        heading: "Corrections",
        paragraphs: [
          "Once signed in, you can say what is wrong on a panda, what you believe is right, and the name and link or citation of a source. A submission goes to review. It does not change the published page by itself.",
          "Send only what you believe is accurate and what you have a right to send. Do not put private material in a source link. The submission form does not upload files.",
        ],
      },
      {
        id: "use",
        heading: "How to use it",
        paragraphs: [
          "Use your own phone number, email address, or Apple ID. Do not try to sign in as someone else, or interfere with the website or the app.",
          "A photograph's credit and license are shown with the photograph. Published panda information comes from a published release and changes when a newer release is published.",
          "The operator can mark an account as suspended. A suspended account cannot be used.",
        ],
      },
      {
        id: "privacy-link",
        heading: "Privacy",
        paragraphs: [
          "What an account stores, what export and deletion remove, and what remains is described in the Privacy policy.",
        ],
      },
      {
        id: "changes",
        heading: "This text, and contact",
        paragraphs: [
          "The words on this page are the current text. There is no separate channel that announces changes. When the text changes, this page changes with it.",
          `${LEGAL_PLACEHOLDERS.en.operator}, ${LEGAL_PLACEHOLDERS.en.email}.`,
        ],
      },
    ],
  },
};

const privacy: Record<PublicLocale, LegalDocument> = {
  zh: {
    kind: "privacy",
    path: "/privacy",
    title: "隐私政策",
    description: `吱熊猫隐私政策${draftWord.zh}。说明账号、关注、见过、图鉴、纠错、通知、导出和注销实际如何处理。`,
    draftBanner: isDraft ? draftBanner.zh : null,
    effective: `生效日期：${LEGAL_PLACEHOLDERS.zh.effectiveDate}`,
    relatedLabel: "用户协议",
    relatedPath: "/terms",
    sections: [
      {
        id: "scope",
        heading: "这份政策说明什么",
        paragraphs: [
          `这是吱熊猫网站（www.zhipanda.com）和吱熊猫 App 的隐私政策${draftWord.zh}，由 ${LEGAL_PLACEHOLDERS.zh.operator} 提供。联系邮箱是 ${LEGAL_PLACEHOLDERS.zh.email}。生效日期是 ${LEGAL_PLACEHOLDERS.zh.effectiveDate}。`,
          "网站和 App 没有接入广告。我们不出售个人信息。网站用 Cloudflare Web Analytics 统计访问量，见下面「网站访问统计」。App 在你同意之后记录使用情况，发到吱熊猫自己的接口，见下面「App 使用情况」；App 没有接入第三方分析产品。",
          "不登录也可以阅读已发布的熊猫资料。下面的账号数据，只在你登录并使用相应功能时产生。",
        ],
      },
      {
        id: "account",
        heading: "账号和登录",
        paragraphs: [
          "邮箱地址。用来接收登录验证码。你打开邮件通知之后，也用来发送通知邮件。",
          "手机号。在 App 里使用中国大陆手机号（+86）登录或绑定时，手机号保存在 Supabase Auth，用来发送登录、绑定和敏感操作确认的短信验证码。短信通过阿里云短信发送。在 App 的「账号与数据」里可以绑定手机号；只要还保留另一种登录方式，也可以解绑。吱熊猫自己的业务资料表不存手机号，也不保存验证码本身。",
          "Sign in with Apple。在支持的 iOS 设备上选择通过 Apple 登录时，App 向 Apple 请求姓名和邮箱权限，并将 Apple 身份凭证交给 Supabase Auth 验证。Supabase Auth 保存 Apple 账户标识，以及你选择提供的邮箱或 Apple 隐藏邮箱（中继邮箱）；吱熊猫的业务资料表不单独保存 Apple 返回的姓名。在服务端已配置撤销功能时，登录或再次验证期间 Apple 返回的授权码会被换取为刷新令牌，加密保存在吱熊猫数据库里，仅用于在你注销账号时向 Apple 撤销授权。App 内目前没有单独的 Apple 解绑按钮，如需取消授权，可在 Apple ID 设置中移除吱熊猫；注销账号完成后，已保存的 Apple 撤销令牌会被撤销并删除。",
          "登录会话。Supabase Auth 保存会话。网站把会话放在浏览器 Cookie 里。App 把会话放在设备的安全存储里。网页预览改用浏览器存储。",
          "显示名，以及账号上的简介栏位。账号状态和创建时间。",
          "邮箱和短信验证码由 Supabase Auth 生成，短信验证码经阿里云短信发出。吱熊猫的资料库不保存验证码本身。",
        ],
      },
      {
        id: "records",
        heading: "你在使用中留下的记录",
        paragraphs: [
          "关注。你关注了哪些熊猫，以及关注的时间。",
          "见过。你标记见过的熊猫，以及那一天。",
          "图鉴和游戏。登录后保存的猜熊猫作答（题目、你的选择、是否答对、时间）、每日熊猫的结果（日期、熊猫、是否猜中、猜了几次），以及因此记入图鉴的熊猫。未登录时，猜熊猫只核对答案，不写入账号。",
          "合集。合集的名称，以及里面的熊猫。",
          "去过的地点。你记下的地点和日期。",
          "纠错。哪只熊猫、你建议的内容、你给出的来源名称和链接或出处，以及审核状态。审核人员可以看见。它不会自动出现在公开页面上。若审核采纳，公开的熊猫资料可能会随之更新。公开页面显示的是已发布的资料和来源，不显示你的账号。",
        ],
      },
      {
        id: "notices",
        heading: "通知",
        paragraphs: [
          "关注熊猫之后，App 内可以收到两类通知：资料更新，以及资料下线或恢复。每一类都可以分别打开或关闭 App 内通知和邮件。",
          "默认打开 App 内通知，默认不发邮件。只有你打开邮件、并且邮件发送已配置时，才会把通知发到账号邮箱。邮件由 Resend 发出。",
          "通知记录包括内容、类别，以及你是否看过、读过。",
        ],
      },
      {
        id: "ask-panda",
        heading: "问问熊猫",
        paragraphs: [
          "「问问熊猫」在 App 里，登录后才能用。它只根据吱熊猫已发布的学习内容和熊猫资料回答，并在答案下面列出出处。",
          "你输入的问题会发给 Cloudflare Workers AI，在 Cloudflare 上检索资料并生成回答。回答之后，问题和回答都不保存：资料库不写问题文字，接口日志和 AI 网关日志也不记录问题或回答，只记下结果类别、用时这类不含内容的信息。",
          "为了限制用量，资料库按北京时间记下你当天问了几次（每天最多 20 次），以及全站当天的总次数。这个次数会出现在导出里，注销时删除。",
          "问问熊猫不会根据照片或长相判断是哪只熊猫，遇到这类问题会改为给出认脸指南。",
        ],
      },
      {
        id: "web-analytics",
        heading: "网站访问统计",
        paragraphs: [
          "网站 www.zhipanda.com 使用 Cloudflare Web Analytics 统计页面访问量和加载速度。它不使用 Cookie，也不把访问记录关联到你的账号。",
          "App 没有接入 Cloudflare Web Analytics 或其他第三方分析产品。",
        ],
      },
      {
        id: "app-usage",
        heading: "App 使用情况",
        paragraphs: [
          "第一次打开 App 时会问你是否同意记录使用情况。不同意也能正常使用。以后可以在「设置」的「帮助改进吱熊猫」里改；关掉之后不再记录，还没发出的记录会从设备上删掉。",
          "同意之后记录这些操作：打开 App、看了哪只熊猫和哪个场馆（以及从哪一页进来）、关注、打卡、分享、登录方式、打开通知的类别、猜熊猫是否答对，以及 App 版本和系统类型（iOS、Android 或网页）。每条记录带一个时间和一个随机安装编号。",
          "安装编号是 App 第一次发送时随机生成的，不是设备的硬件编号或广告标识。不记录你写的文字、位置、IP 地址和通讯录。",
          "记录先存在设备上，有网络时发到吱熊猫的接口（api.zhipanda.com），存进吱熊猫自己的数据库，不经过第三方分析服务。登录之后，这台设备之前的记录会关联到你的账号。",
          "用途是统计有多少人在用、哪些功能有人用、新用户是否留下来，用来决定改进哪些功能。不用来投放广告，不出售，也不用来给你个人做推荐。",
        ],
      },
      {
        id: "device",
        heading: "只留在设备上的内容",
        paragraphs: [
          "这些内容留在你的浏览器或手机上，不因为你登录就上传。",
          "网站的浏览器会记住最近打开过的熊猫（只记标识），以及当天每日熊猫的猜测。它也记住你选的“我的熊猫”、认脸时认得的熊猫，还有要再考你的题目。打开首页或“我的熊猫”时，为了取它们现在的名字、照片和生日，这些熊猫的标识会随请求发给我们。请求不带你的登录信息，我们不会把它和你的账号对应起来。你在生日页选的日期留在网址里；为了取那天熊猫的照片，日期会随请求发给我们，我们不把它记到账号、数据库或日志里。一次还没保存到账号的游戏结果，会暂存在这次浏览的会话里。",
          "App 会保存最近成功打开过的公开页面，以便没有网络时阅读。包括熊猫列表、地点、家谱、经历、机构和资料更新，以及最近打开的 30 个熊猫或机构页面。这是已经公开的页面，不是你的关注或见过。照片由图片组件缓存在设备上。每日熊猫当天的猜测也写在设备上，以便重新打开时接着玩。",
          "App 里选择的外观（跟随系统、浅色或深色）保存在设备上。",
          "你在 App 的地图上点“从我的位置数起”并允许以后，手机会把你的大概位置交给 App，用来算每个熊猫的家离你多远。这个位置不上传，也不保存，关掉 App 就没有了。",
        ],
      },
      {
        id: "processors",
        heading: "谁在处理这些数据",
        paragraphs: [
          "Cloudflare 托管网站和接口。网站是 www.zhipanda.com，接口是 api.zhipanda.com。Cloudflare 也提供网站访问统计（Web Analytics），以及问问熊猫用到的 Workers AI 和资料检索。",
          "Supabase 提供登录（邮箱验证码、短信验证码、Apple 登录和会话）和存放账号与上述记录的数据库。",
          "阿里云短信在短信服务已配置时，负责把 Supabase Auth 生成的短信验证码发送到中国大陆手机号。",
          "Apple 在你选择使用 Sign in with Apple 登录或再次验证时提供身份验证，并在服务端已配置撤销功能且你注销账号时接收令牌撤销请求。",
          "Resend 在邮件通知已配置、且你打开了对应邮件开关时发送通知邮件。没有配置时，邮件不会发出。",
          "你写给 hello@zhipanda.com 的邮件，由 Cloudflare Email Routing 转发到运营方的 Gmail 邮箱（Google 提供）；我们从这个地址的回信经 Resend 发出。邮件内容留在这两个邮箱服务里，不进吱熊猫的资料库。",
        ],
      },
      {
        id: "logs",
        heading: "日志",
        paragraphs: [
          "接口为每次请求分配一个请求编号。请求失败时，日志记下方法、路径（不含查询参数）、状态和错误。工作进程第一次启动时，日志记下它已启动，以及这一次的方法和路径。",
          "这些日志写在 Cloudflare Workers Logs，用来排查故障。它们不是一份你浏览了哪些熊猫的分析记录。普通请求的日志字段里不写邮箱。使用情况记录另外保存，见上面「App 使用情况」。",
        ],
      },
      {
        id: "export-deletion",
        heading: "导出和注销",
        paragraphs: [
          "在 App 的「账号与数据」里，完成最近的本人验证（Apple 再次验证、邮箱验证码或短信验证码）之后，可以申请导出或注销。",
          "导出是一份 JSON。里面有账号标识、邮箱、账号状态、时间、显示名和简介，关注、合集、去过的地点、见过，猜熊猫作答、图鉴和每日熊猫结果，问问熊猫每天的提问次数（不含问题），关联到账号的 App 使用情况记录，以及通知偏好和通知内容。手机号、Apple 账户标识和加密保存的 Apple 撤销令牌存放在认证服务或内部撤销表中，不包含在导出的 JSON 里。导出文件可下载 24 小时，到期后这份副本失效。申请记录会留下。",
          "注销完成时：关注、合集、去过的地点和见过会被删除。猜熊猫作答、图鉴、每日熊猫结果和问问熊猫的提问次数会被删除。关联到账号的 App 使用情况记录会被删除。通知偏好会被删除。通知正文会被换成一条已清除的标记，类别和时间可能还在，尚未发出的通知邮件不再发送。显示名和简介会被删除。账号上的邮箱会被清空，账号标记为已注销。账号的内部标识，以及一条记下这次注销的状态记录，会留下。你在申请里写的原因，会留在这条申请记录里。",
          "已提交的纠错会留在审核记录里。纠错的内容和审核过程都保留。提交人的账号关联，以及能把纠错认回这个人的标识，会被去掉。",
          "用来登录的邮箱、手机号、Apple 登录关联和会话保存在 Supabase Auth。账号资料清除完成之后，如有已保存的 Apple 撤销令牌，会先向 Apple 发起撤销并删除该令牌，然后删除这条 Supabase Auth 登录记录。",
        ],
      },
      {
        id: "retention",
        heading: "保存多久",
        paragraphs: [
          "账号里的关注、见过、合集、地点和游戏结果，会保留到你自己删掉，或者注销完成。导出副本保留不超过 24 小时。",
          "纠错为审核而保留。注销之后，纠错还在，但不再关联到已注销的账号。",
          "设备上的公开页面副本，会在超出最近打开的数量时丢掉较旧的单页。外观设置会留到你改掉或卸掉 App。退出登录会清掉设备上的会话。",
          "关联到账号的 App 使用情况记录，保留到注销完成。没有登录时产生的记录只带随机安装编号，超过 90 天后由后台定时任务自动删除。",
          "加密保存的 Apple 撤销令牌保留到注销完成，撤销成功后随即删除。",
          "故障日志没有在应用里另设保存期限。",
        ],
      },
      {
        id: "choices",
        heading: "你可以做什么",
        paragraphs: [
          "可以在「设置」里关掉「帮助改进吱熊猫」、退出登录、修改显示名、分别开关两类通知的 App 内和邮件、取消关注、取消见过、删除合集和去过的记录。",
          "可以申请导出，或申请注销。注销会删掉什么、纠错会留下什么，写在上面。",
          "《用户协议》和这份政策可以从网站页脚，以及 App「我的」里打开。",
        ],
      },
      {
        id: "contact",
        heading: "联系",
        paragraphs: [
          `${LEGAL_PLACEHOLDERS.zh.operator}，${LEGAL_PLACEHOLDERS.zh.email}。`,
        ],
      },
    ],
  },
  en: {
    kind: "privacy",
    path: "/privacy",
    title: "Privacy",
    description: `${isDraft ? "Draft privacy policy" : "Privacy policy"} for ZhiPanda. It describes accounts, follows, seen marks, the panda book, corrections, notices, export, and deletion as they work today.`,
    draftBanner: isDraft ? draftBanner.en : null,
    effective: `Effective date: ${LEGAL_PLACEHOLDERS.en.effectiveDate}`,
    relatedLabel: "Terms",
    relatedPath: "/terms",
    sections: [
      {
        id: "scope",
        heading: "What this policy covers",
        paragraphs: [
          `This is the ${draftWord.en}privacy policy for the ZhiPanda website (www.zhipanda.com) and the ZhiPanda app, provided by ${LEGAL_PLACEHOLDERS.en.operator}. The contact email is ${LEGAL_PLACEHOLDERS.en.email}. The effective date is ${LEGAL_PLACEHOLDERS.en.effectiveDate}.`,
          "The website and the app do not include an advertising network. We do not sell personal information. The website counts visits with Cloudflare Web Analytics, described under Website visit statistics below. With your agreement the app records how it is used and sends that to ZhiPanda's own API, described under App usage below. The app has no third-party analytics product.",
          "Published panda pages can be read without an account. The account data below exists only after you sign in and use that feature.",
        ],
      },
      {
        id: "account",
        heading: "Account and sign-in",
        paragraphs: [
          "Email address. It receives the sign-in code and, if you turn email notices on, notification email.",
          "Phone number. When you sign in with or bind a mainland China mobile number (+86) in the app, Supabase Auth stores the number and uses it to send SMS codes for sign-in, binding, and sensitive-action verification. SMS codes are delivered through Aliyun SMS. You can bind a phone number under Account and data in the app, and unbind it while another sign-in method remains. ZhiPanda's own account table does not store the phone number or the code.",
          "Sign in with Apple. When you choose Sign in with Apple on a supported iOS device, the app requests your name and email scope and passes Apple's identity token to Supabase Auth. Supabase Auth stores your Apple identifier and, depending on what you choose to share, your email address or Apple's hidden relay email; ZhiPanda's profile table does not store the name returned by Apple. When server-side revocation is configured, the authorization code Apple returns during sign-in or re-verification is exchanged for a refresh token, encrypted, and stored in ZhiPanda's database solely to revoke authorization with Apple when your account is deleted. There is no separate unlink button for Apple inside the app; you can revoke ZhiPanda's access in your Apple ID settings. When account deletion completes, any stored Apple revocation token is revoked and deleted.",
          "Sign-in session. Supabase Auth stores the session. The website keeps it in a browser cookie. The app keeps it in the device's secure storage. A web preview uses browser storage instead.",
          "Display name, and the account's introduction field. Account state and the time the account was created.",
          "Supabase Auth generates email and SMS codes, and Aliyun SMS delivers SMS codes. ZhiPanda's database does not keep the codes themselves.",
        ],
      },
      {
        id: "records",
        heading: "What you save while using ZhiPanda",
        paragraphs: [
          "Follows. Which pandas you follow, and when.",
          "Seen. Which panda you marked as seen, and the day.",
          "Panda book and games. Guess Panda answers saved while signed in (the question, your choice, whether it was right, and when), Daily Panda results (the date, the panda, whether you solved it, and how many guesses), and the pandas those games add to your book. Signed out, Guess Panda only checks the answer and does not write it to an account.",
          "Collections. The collection's name and the pandas in it.",
          "Visits. The place and the day you record.",
          "Corrections. The panda, what you proposed, the source name and link or citation, and the review status. Reviewers can see it. It is not placed on the public page by itself. If a reviewer accepts it, the published panda information may change. The public page shows the published information and its sources, not your account.",
        ],
      },
      {
        id: "notices",
        heading: "Notices",
        paragraphs: [
          "After you follow a panda, the app can show two kinds of notice: information updates, and a page taken down or restored. Each kind can be turned on or off separately for the in-app inbox and for email.",
          "In-app notices are on unless you turn them off. Email is off unless you turn it on. Email is sent to the account address only when you turn it on and email delivery is configured. Resend sends that mail.",
          "A notice record includes its content, its category, and whether you have seen or read it.",
        ],
      },
      {
        id: "ask-panda",
        heading: "Ask Panda",
        paragraphs: [
          "Ask Panda is in the app and needs you to be signed in. It answers only from ZhiPanda's published learning material and panda information, and lists its sources under each answer.",
          "The question you type is sent to Cloudflare Workers AI, which searches that material and writes the answer on Cloudflare. Neither the question nor the answer is kept afterwards: the database does not store the question text, and neither the API logs nor the AI gateway logs record the question or the answer, only content-free details such as the kind of result and how long it took.",
          "To limit use, the database counts how many questions you asked on each day, by Beijing time (at most 20 a day), and how many were asked app-wide that day. Your count is in the export and is deleted with the account.",
          "Ask Panda does not tell you which panda is in a photo or matches a description. For those questions it shows the face guides instead.",
        ],
      },
      {
        id: "web-analytics",
        heading: "Website visit statistics",
        paragraphs: [
          "The website www.zhipanda.com uses Cloudflare Web Analytics to count page visits and measure loading speed. It sets no cookie and does not link visits to your account.",
          "The app does not include Cloudflare Web Analytics or any other third-party analytics product.",
        ],
      },
      {
        id: "app-usage",
        heading: "App usage",
        paragraphs: [
          "The first time you open the app, it asks whether it may record how you use it. The app works the same if you say no. You can change this later with Help improve ZhiPanda in Settings. When you turn it off, nothing more is recorded and records not yet sent are deleted from the device.",
          "With your agreement the app records these actions: opening the app, which panda and which venue you view (and which page you came from), follows, check-ins, shares, the sign-in method, the category of a notice you open, whether a Guess Panda answer was right, and the app version and system (iOS, Android, or web). Each record has a time and a random install id.",
          "The install id is made at random the first time the app sends records. It is not a hardware id or an advertising id. The app does not record text you write, your location, your IP address, or your contacts.",
          "Records wait on the device and go to ZhiPanda's API (api.zhipanda.com) when there is a connection. They are stored in ZhiPanda's own database and do not pass through a third-party analytics service. After you sign in, earlier records from this device are linked to your account.",
          "They are used to count how many people use the app, which features are used, and whether new users stay, so we can decide what to improve. They are not used for advertising, not sold, and not used to make personal recommendations.",
        ],
      },
      {
        id: "device",
        heading: "What stays on your device",
        paragraphs: [
          "This stays in your browser or on your phone. Signing in does not upload it.",
          "The website remembers recently opened pandas (identifiers only) and the current day's Daily Panda guesses. It also remembers the panda you chose as yours, the pandas you recognised in the face game, and the questions to ask again. When you open the home page or “My Pandas”, the identifiers of these pandas are sent to us, to fetch their current names, photos and birthdays. The request does not carry your sign-in, and we do not link it to your account. The day you choose on the birthday page stays in the address. To fetch the photos of the pandas born then, the day is sent to us with the request; we do not record it in an account, a database or our logs. A game result that has not been saved to an account yet sits in that browsing session.",
          "The app keeps public pages it has opened so they can be read without a connection: panda lists, places, families, life events, institutions, and updates, plus the 30 panda or institution pages opened most recently. Those are published pages, not your follows or seen marks. Photographs are cached on the device by the image component. The day's Daily Panda guesses are also stored on the device so the puzzle can resume.",
          "The appearance you choose in the app (match the system, light, or dark) is stored on the device.",
          "If you tap “从我的位置数起” (count from where I am) on the app's map and allow it, the phone gives the app your approximate location, to work out how far each panda home is from you. It is not uploaded or stored, and is gone when you close the app.",
        ],
      },
      {
        id: "processors",
        heading: "Who processes this",
        paragraphs: [
          "Cloudflare hosts the website and the API. The website is www.zhipanda.com. The API is api.zhipanda.com. Cloudflare also provides the website visit statistics (Web Analytics), and the Workers AI and search that Ask Panda uses.",
          "Supabase provides sign-in (email codes, SMS codes, Sign in with Apple, and sessions) and the database that stores accounts and the records above.",
          "Aliyun SMS delivers SMS verification codes generated by Supabase Auth to mainland China mobile numbers when SMS delivery is configured.",
          "Apple provides identity verification when you choose Sign in with Apple to sign in or re-verify, and receives the token revocation request when your account is deleted (if server-side revocation is configured).",
          "Resend sends notification email when email delivery is configured and you have turned that email notice on. If it is not configured, the email is not sent.",
          "Mail you send to hello@zhipanda.com is forwarded by Cloudflare Email Routing to the operator's Gmail mailbox (provided by Google); our replies from that address are sent through Resend. That mail stays with those email services and is not stored in ZhiPanda's database.",
        ],
      },
      {
        id: "logs",
        heading: "Logs",
        paragraphs: [
          "The API assigns a request id to each request. When a request fails, the log records the method, the path without the query string, the status, and the error. When a worker process starts, the log records that it started and the method and path of that first request.",
          "Those logs go to Cloudflare Workers Logs so failures can be diagnosed. They are not a browsing history of which pandas you opened. An ordinary request log does not include your email address as one of its fields. Usage records are kept separately, as described under App usage above.",
        ],
      },
      {
        id: "export-deletion",
        heading: "Export and deletion",
        paragraphs: [
          "In the app, under Account and data, you can request an export or deletion after a recent verification (Apple re-authentication, an email code, or an SMS code).",
          "The export is a JSON file. It includes the account id, email, account state, times, display name and introduction, follows, collections, visits, seen marks, Guess Panda answers, panda-book entries, Daily Panda results, Ask Panda daily question counts (without the questions), app usage records linked to the account, notification preferences, and notification content. Phone numbers, Apple identifiers, and encrypted Apple revocation tokens are held in Supabase Auth or the internal revocation table and are not included in the export JSON. The file can be downloaded for 24 hours. After that, this copy expires. The request record remains.",
          "When deletion finishes: follows, collections, visits, and seen marks are deleted. Guess Panda answers, panda-book entries, Daily Panda results, and Ask Panda question counts are deleted. App usage records linked to the account are deleted. Notification preferences are deleted. Notification text is replaced with an erased marker. The category and time may remain, and notification email that has not been sent is not sent. The display name and introduction are deleted. The email on the panda account is cleared and the account is marked deleted. The internal account id remains, along with a state record of this deletion. A reason you wrote on the request stays on that request record.",
          "Submitted corrections stay in the review records. The correction and its review history are kept. The link to the account, and the identifiers that could tie the correction back to the person, are removed.",
          "The email address, phone number, Apple sign-in link, and session used to sign in are stored by Supabase Auth. After the panda account data has been cleared, any stored Apple revocation token is revoked with Apple and deleted, and the Supabase Auth sign-in record is deleted.",
        ],
      },
      {
        id: "retention",
        heading: "How long it is kept",
        paragraphs: [
          "Follows, seen marks, collections, visits, and game results stay until you delete them or deletion of the account finishes. An export copy is kept for no more than 24 hours.",
          "Corrections are kept for review. After account deletion they remain, no longer linked to the deleted account.",
          "On the device, older individual public pages are dropped once the recent-page limit is passed. Appearance stays until you change it or remove the app. Signing out clears the session stored on the device.",
          "App usage records linked to an account are kept until deletion of the account finishes. Records made while signed out carry only the random install id and are automatically deleted by a scheduled background task after 90 days.",
          "Any encrypted Apple revocation token is kept until account deletion completes, when it is revoked and deleted.",
          "The application does not set a separate retention period for the failure logs.",
        ],
      },
      {
        id: "choices",
        heading: "What you can do",
        paragraphs: [
          "You can turn off Help improve ZhiPanda in Settings, sign out, change your display name, turn each notice kind on or off for the app and for email, unfollow, remove a seen mark, and delete a collection or a visit.",
          "You can request an export or deletion. What deletion removes, and that corrections stay without your account, is above.",
          "These Terms and this Privacy policy can be opened from the website footer and from Me in the app.",
        ],
      },
      {
        id: "contact",
        heading: "Contact",
        paragraphs: [
          `${LEGAL_PLACEHOLDERS.en.operator}, ${LEGAL_PLACEHOLDERS.en.email}.`,
        ],
      },
    ],
  },
};
