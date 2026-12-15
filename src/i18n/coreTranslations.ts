import { appTranslations } from './translations/app';
import { headerTranslations } from './translations/header';
import { chatInputTranslations } from './translations/chatInput';
import { messagesTranslations } from './translations/messages';
import { historyTranslations } from './translations/history';
import { libraryTranslations } from './translations/library';
import { commonTranslations } from './translations/common';
import { chatTranslations } from './translations/chat';
import { ttsStyleTranslations } from './voiceStyleTranslations';
import type { SupportedLanguage } from './languageRegistry';
import type { TranslationMap } from './translationTypes';
export type { SupportedLanguage } from './languageRegistry';
// Types live in a leaf module so feature packs can import them without
// reaching back into this file (which imports their values) — keeps the
// module graph acyclic.
export type { TranslationMap } from './translationTypes';

/**
 * Shell / always-mounted chrome strings that must work before lazy feature
 * packs (settings, etc.) are registered via `ensureFeatureTranslations`.
 *
 * Keep this list minimal and only for UI that renders on the main shell path
 * (sidebar, chat toolbar, PWA banner, the `?mcp=` share gate that pops on first
 * paint). Full settings copy lives under `src/i18n/translations/settings/*` and
 * is loaded on demand.
 *
 * A key belongs here when its component can mount before the settings pack has
 * ever been requested — otherwise `getTranslator` falls through to the raw key
 * and the UI renders `settingsMcpShareTitle` instead of a sentence. Any such
 * component must be listed in the shell-surface test in
 * `src/i18n/translationCoverage.test.ts`.
 */
const shellFeatureTranslations: TranslationMap = {
  settingsThinkingMode: {
    en: 'Reasoning Mode',
    zh: '推理模式',
    ja: '推論モード',
    de: 'Reasoning-Modus',
    es: 'Modo de razonamiento',
    ko: '추론 모드',
    fr: 'Mode de raisonnement',
  },
  // Sidebar + settings modal chrome (modal also loads the full settings pack).
  settingsTitle: {
    en: 'Settings',
    zh: '设置',
    ja: '設定',
    ko: '설정',
    es: 'Ajustes',
    fr: 'Paramètres',
    de: 'Einstellungen',
  },
  // Chat toolbar selectors (mounted before settings pack).
  settingsTtsVoice: { en: 'Speech Voice', zh: '语音音色', ja: '音声', ko: '음성', es: 'Voz', fr: 'Voix', de: 'Stimme' },
  settingsMediaResolution: {
    en: 'Input Detail Level',
    zh: '输入细节等级',
    ja: '入力の詳細レベル',
    ko: '입력 세부 수준',
    es: 'Nivel de detalle de entrada',
    fr: "Niveau de détail d'entrée",
    de: 'Detailgrad der Eingabe',
  },
  // CamelCase labels used by MediaResolutionSelector on the chat chrome.
  mediaResolutionUnspecified: {
    en: 'Auto (Default)',
    zh: '自动（默认）',
    ja: '自動（デフォルト）',
    ko: '자동 (기본값)',
    es: 'Automático (predeterminado)',
    fr: 'Auto (par défaut)',
    de: 'Automatisch (Standard)',
  },
  mediaResolutionLow: {
    en: 'Low (Faster)',
    zh: '低（较快）',
    ja: '低（高速）',
    ko: '낮음 (빠름)',
    es: 'Bajo (más rápido)',
    fr: 'Faible (plus rapide)',
    de: 'Niedrig (schneller)',
  },
  mediaResolutionMedium: {
    en: 'Medium (Balanced)',
    zh: '中（平衡）',
    ja: '中（バランス）',
    ko: '중간 (균형)',
    es: 'Medio (equilibrado)',
    fr: 'Moyen (équilibré)',
    de: 'Mittel (ausgewogen)',
  },
  mediaResolutionHigh: {
    en: 'High (Detail)',
    zh: '高（细节）',
    ja: '高（詳細）',
    ko: '높음 (세부 묘사)',
    es: 'Alto (detallado)',
    fr: 'Élevé (détaillé)',
    de: 'Hoch (detailliert)',
  },
  mediaResolutionUltraHigh: {
    en: 'Ultra High (Images only)',
    zh: '超高（仅限图片）',
    ja: '超高（画像のみ）',
    ko: '매우 높음 (이미지만)',
    es: 'Ultra alto (solo imágenes)',
    fr: 'Ultra élevé (images uniquement)',
    de: 'Ultrahoch (nur Bilder)',
  },
  mediaResolutionLiveTokensPerImage: {
    en: '{count} tokens / image',
    zh: '{count} tokens / 张图片',
    ja: '{count} トークン / 枚',
    ko: '{count} 토큰 / 이미지',
    es: '{count} tokens / imagen',
    fr: '{count} tokens / image',
    de: '{count} Tokens / Bild',
  },
  // PWA update banner (always available).
  aboutUpdateReady: {
    en: 'Update ready to refresh',
    zh: '发现可用更新',
    ja: '更新の準備ができました',
    ko: '새로고침하여 업데이트 준비 완료',
    es: 'Actualización lista para recargar',
    fr: 'Mise à jour prête à être installée',
    de: 'Update bereit zum Aktualisieren',
  },
  pwaUpdateRefreshPrompt: {
    en: 'Refresh to update the installed shell and latest assets.',
    zh: '刷新以更新已安装的应用外壳和最新资源。',
    ja: '再読み込みすると、インストール済みのシェルと最新のアセットが更新されます。',
    ko: '새로고침하여 설치된 셸과 최신 리소스를 업데이트하세요.',
    es: 'Actualiza para renovar el shell instalado y los recursos más recientes.',
    fr: 'Actualisez pour mettre à jour le shell installé et les dernières ressources.',
    de: 'Neu laden, um die installierte Shell und die neuesten Ressourcen zu aktualisieren.',
  },
  pwaUpdateLater: { en: 'Later', zh: '稍后', ja: '後で', ko: '나중에', es: 'Más tarde', fr: 'Plus tard', de: 'Später' },
  assistantApiKeyDialogTitle: {
    en: 'Secure API Key Entry',
    zh: '安全录入 API 密钥',
    ja: 'APIキーの安全な入力',
    es: 'Entrada segura de clave API',
    ko: '보안 API 키 입력',
    fr: 'Saisie sécurisée de la clé API',
    de: 'Sichere API-Schlüsseleingabe',
  },
  assistantApiKeyDialogDesc: {
    en: 'Enter the API key for {name}. It is saved in this browser and kept out of the chat.',
    zh: '为 {name} 输入 API 密钥。密钥保存在当前浏览器中，不会写入对话。',
    ja: '{name} の API キーを入力してください。キーはこのブラウザに保存され、チャットには含まれません。',
    es: 'Introduce la clave API de {name}. Se guarda en este navegador y no se incluye en el chat.',
    ko: '{name}의 API 키를 입력하세요. 키는 이 브라우저에 저장되며 대화에 포함되지 않습니다.',
    fr: 'Saisissez la clé API de {name}. Elle est enregistrée dans ce navigateur et ne figure pas dans la conversation.',
    de: 'Gib den API-Schlüssel für {name} ein. Er wird in diesem Browser gespeichert und erscheint nicht im Chat.',
  },
  assistantApiKeyDialogSave: {
    en: 'Save Key',
    zh: '保存密钥',
    ja: 'キーを保存',
    ko: '키 저장',
    es: 'Guardar clave',
    fr: 'Enregistrer la clé',
    de: 'Schlüssel speichern',
  },
  thirdPartyHideKey: {
    en: 'Hide Key',
    zh: '隐藏密钥',
    ja: 'キーを非表示',
    ko: '키 숨기기',
    es: 'Ocultar clave',
    fr: 'Masquer la clé',
    de: 'Schlüssel verbergen',
  },
  thirdPartyShowKey: {
    en: 'Show Key',
    zh: '显示密钥',
    ja: 'キーを表示',
    ko: '키 표시',
    es: 'Mostrar clave',
    fr: 'Afficher la clé',
    de: 'Schlüssel anzeigen',
  },
  thirdPartyApiKeyLabel: {
    en: 'API Key',
    zh: 'API 密钥',
    ja: 'APIキー',
    ko: 'API 키',
    es: 'Clave API',
    fr: 'Clé API',
    de: 'API-Schlüssel',
  },
  settingsMcpCancel: {
    en: 'Cancel',
    zh: '取消',
    ja: 'キャンセル',
    es: 'Cancelar',
    ko: '취소',
    fr: 'Annuler',
    de: 'Abbrechen',
  },
  settingsMcpShareTitle: {
    en: 'Add shared MCP servers?',
    zh: '是否添加分享的 MCP 服务器？',
    ja: '共有されたMCPサーバーを追加しますか？',
    es: '¿Añadir los servidores MCP compartidos?',
    ko: '공유된 MCP 서버를 추가할까요?',
    fr: 'Ajouter les serveurs MCP partagés ?',
    de: 'Geteilte MCP-Server hinzufügen?',
  },
  settingsMcpShareBody: {
    en: 'They are added disabled. You will be asked to trust each one before it runs.',
    zh: '它们会以停用状态添加。运行前需要你逐一确认信任。',
    ja: '無効な状態で追加されます。実行前にそれぞれ信頼の確認が必要です。',
    es: 'Se añaden desactivados. Se pedirá confirmar confianza en cada uno antes de ejecutarlos.',
    ko: '비활성 상태로 추가됩니다. 실행 전에 각각 신뢰 확인이 필요합니다.',
    fr: 'Ils sont ajoutés désactivés. Chaque serveur demandera une confirmation de confiance avant exécution.',
    de: 'Sie werden deaktiviert hinzugefügt. Vor der Ausführung ist je Server eine Vertrauensbestätigung nötig.',
  },
  settingsMcpShareAction: {
    en: 'Add servers',
    zh: '添加服务器',
    ja: 'サーバーを追加',
    es: 'Añadir servidores',
    ko: '서버 추가',
    fr: 'Ajouter les serveurs',
    de: 'Server hinzufügen',
  },
  settingsGenerateQuadImagesTooltip: {
    en: 'When enabled, image-generation prompts will produce four independent variations at once. This will consume more API credits.',
    zh: '启用后，图片生成提示词将一次性生成四张独立变体。这将消耗更多 API 用量。',
    ja: '有効にすると、画像生成プロンプトで一度に4つの独立したバリエーションが生成されます。APIクレジットを多く消費します。',
    de: 'Wenn aktiviert, erzeugen Bildgenerierungs-Prompts vier unabhängige Variationen auf einmal. Dies verbraucht mehr API-Credits.',
    es: 'Cuando esté habilitado, las solicitudes de generación de imágenes producirán cuatro variaciones independientes a la vez. Esto consumirá más créditos de API.',
    ko: '활성화하면 이미지 생성 프롬프트가 한 번에 네 가지 독립적인 변형을 생성합니다. API 크레딧이 더 많이 소모됩니다.',
    fr: "Lorsqu'ils sont activés, les prompts de génération d'images produiront quatre variations indépendantes à la fois. Cela consommera plus de crédits API.",
  },
  apiRuntimeKeyNotConfigured: {
    en: 'API Key not configured.',
    zh: 'API 密钥未配置。',
    ja: 'APIキーが未設定です。',
    ko: 'API 키가 구성되지 않았습니다.',
    es: 'Clave de API no configurada.',
    fr: 'Clé API non configurée.',
    de: 'API-Schlüssel nicht konfiguriert.',
  },
  // Deployment password prompt (ServerAccessPasswordPrompt). It mounts on the
  // shell before the settings pack is requested, so its copy must be eager.
  serverAccessPasswordPromptTitle: {
    en: 'This deployment needs an access password',
    zh: '此部署需要访问口令',
    ja: 'このデプロイにはアクセスパスワードが必要です',
    ko: '이 배포에는 접근 비밀번호가 필요합니다',
    es: 'Esta implementación requiere una contraseña de acceso',
    fr: "Ce déploiement nécessite un mot de passe d'accès",
    de: 'Diese Bereitstellung erfordert ein Zugriffspasswort',
  },
  serverAccessPasswordPromptBody: {
    en: 'Enter the ACCESS_PASSWORD you were given. It is stored in this browser only and never leaves it except as a request header.',
    zh: '请输入管理员给你的 ACCESS_PASSWORD。口令只保存在本浏览器，除了作为请求头发送外不会离开。',
    ja: '管理者から受け取った ACCESS_PASSWORD を入力してください。パスワードはこのブラウザにのみ保存されます。',
    ko: '관리자에게 받은 ACCESS_PASSWORD를 입력하세요. 비밀번호는 이 브라우저에만 저장됩니다.',
    es: 'Introduce el ACCESS_PASSWORD que te facilitaron. Solo se guarda en este navegador.',
    fr: "Saisissez l'ACCESS_PASSWORD qui vous a été communiqué. Il n'est conservé que dans ce navigateur.",
    de: 'Geben Sie das ACCESS_PASSWORD ein, das Sie erhalten haben. Es wird nur in diesem Browser gespeichert.',
  },
  serverAccessPasswordPromptPlaceholder: {
    en: 'ACCESS_PASSWORD',
    zh: 'ACCESS_PASSWORD',
    ja: 'ACCESS_PASSWORD',
    ko: 'ACCESS_PASSWORD',
    es: 'ACCESS_PASSWORD',
    fr: 'ACCESS_PASSWORD',
    de: 'ACCESS_PASSWORD',
  },
  serverAccessPasswordPromptSubmit: {
    en: 'Verify and save',
    zh: '验证并保存',
    ja: '確認して保存',
    ko: '확인 후 저장',
    es: 'Verificar y guardar',
    fr: 'Vérifier et enregistrer',
    de: 'Prüfen und speichern',
  },
  serverAccessPasswordPromptInvalid: {
    en: 'That password was rejected by the server.',
    zh: '服务器拒绝了这个口令。',
    ja: 'サーバーがこのパスワードを拒否しました。',
    ko: '서버가 이 비밀번호를 거부했습니다.',
    es: 'El servidor rechazó esa contraseña.',
    fr: 'Le serveur a refusé ce mot de passe.',
    de: 'Der Server hat dieses Passwort abgelehnt.',
  },
  ...ttsStyleTranslations,
};

export const translations: TranslationMap = {
  ...appTranslations,
  ...headerTranslations,
  ...chatInputTranslations,
  ...messagesTranslations,
  ...historyTranslations,
  ...libraryTranslations,
  ...commonTranslations,
  ...chatTranslations,
  ...shellFeatureTranslations,
};

export const registerTranslations = (translationMap: TranslationMap) => {
  Object.assign(translations, translationMap);
};

export const getTranslator =
  (lang: SupportedLanguage) =>
  (
    key: keyof typeof translations | string,
    fallbackOrParams?: string | Record<string, string | number>,
    params?: Record<string, string | number>,
  ): string => {
    const translationSet = translations as TranslationMap;
    const fallback = typeof fallbackOrParams === 'string' ? fallbackOrParams : undefined;
    const interpolationParams =
      typeof fallbackOrParams === 'object' && fallbackOrParams !== null ? fallbackOrParams : params;
    let text = translationSet[key]?.[lang] ?? translationSet[key]?.en ?? fallback ?? key;
    if (interpolationParams) {
      for (const [paramKey, paramVal] of Object.entries(interpolationParams)) {
        text = text.replaceAll(`{${paramKey}}`, String(paramVal));
      }
    }
    return text;
  };

export type Translator = ReturnType<typeof getTranslator>;
