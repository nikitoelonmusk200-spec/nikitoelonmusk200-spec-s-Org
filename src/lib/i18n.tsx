import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

export type AppLanguage = 'pt' | 'fr' | 'en' | 'es' | 'zh' | 'ar';

export interface LanguageOption {
  code: AppLanguage;
  label: string;
  nativeName: string;
  shortCode: string;
  rtl?: boolean;
}

export const APP_LANGUAGES: LanguageOption[] = [
  { code: 'pt', label: 'Português', nativeName: 'Português', shortCode: 'PT' },
  { code: 'fr', label: 'Francês', nativeName: 'Français', shortCode: 'FR' },
  { code: 'en', label: 'Inglês', nativeName: 'English', shortCode: 'EN' },
  { code: 'es', label: 'Espanhol', nativeName: 'Español', shortCode: 'ES' },
  { code: 'zh', label: 'Chinês (Mandarim)', nativeName: '中文 (普通话)', shortCode: 'ZH' },
  { code: 'ar', label: 'Árabe', nativeName: 'العربية', shortCode: 'AR', rtl: true },
];

export interface TranslationStrings {
  tagline: string;
  shortTagline: string;
  heroTitle: string;
  enterBtn: string;
  registerStopBtn: string;
  aboutBtn: string;
  adminAccess: string;
  aboutDesc: string;
  closeBtn: string;
  stopAreaTitle: string;
  stopAreaDesc: string;
  phoneValidationTitle: string;
  phoneValidationDesc: string;
  masterAdminTitle: string;
  masterAdminDesc: string;
  loginTitle: string;
  loginSubtitle: string;
  adminLoginTitle: string;
  adminLoginSubtitle: string;
  stopTab: string;
  adminTab: string;
  identifierPlaceholder: string;
  passwordPlaceholder: string;
  rememberMe: string;
  forgotPassword: string;
  noAccount: string;
  registerHere: string;
  alreadyHaveAccount: string;
  enterHere: string;
  registerTitle: string;
  registerSubtitleSimple: string;
  stopNameLabel: string;
  originCityLabel: string;
  destCityLabel: string;
  managerNameLabel: string;
  phoneContactLabel: string;
  confirmPasswordLabel: string;
  photoOptionalLabel: string;
  choosePhotoBtn: string;
  submitOrderBtn: string;
  acceptTermsPrefix: string;
  acceptTermsLink: string;
  acceptTermsSuffix: string;
  termsModalTitle: string;
  termsModalBody: string;
  pendingTitle: string;
  pendingBadge: string;
  pendingWaitNote: string;
  goToLoginBtn: string;
  goHomeBtn: string;
  verificationNotice: string;
  welcomePrefix: string;
  overviewMenu: string;
  myStopMenu: string;
  vehiclesMenu: string;
  voyagesMenu: string;
  notificationsMenu: string;
  profileMenu: string;
  logoutMenu: string;
  paragensMenu: string;
  validationsMenu: string;
  settingsMenu: string;
  backBtn: string;
}

const TRANSLATIONS: Record<AppLanguage, TranslationStrings> = {
  pt: {
    tagline: 'Viajar é mais fácil na Guiné-Bissau',
    shortTagline: 'Viajar é mais fácil!',
    heroTitle: 'Conectando Paragens, Unindo Pessoas',
    enterBtn: 'Entrar',
    registerStopBtn: 'Registar Paragem',
    aboutBtn: 'Sobre o Guiné-Go',
    adminAccess: 'Administração',
    aboutDesc:
      'O Guiné-Go organiza a rede de transportes rodoviários da Guiné-Bissau ligando Bissau, Gabú e Bafatá através de duas áreas dedicadas:',
    closeBtn: 'Fechar',
    stopAreaTitle: 'Área da Paragem',
    stopAreaDesc: 'Gestão de veículos, viagens, horários e notificações de cada paragem.',
    phoneValidationTitle: 'Validação Telefónica',
    phoneValidationDesc: 'Confirmação por chamada antes da aprovação final da paragem.',
    masterAdminTitle: 'Administração Master',
    masterAdminDesc: 'Controlo global, aprovações, utilizadores e histórico de auditoria.',
    loginTitle: 'Iniciar Sessão',
    loginSubtitle: 'Acesse a sua conta para continuar',
    adminLoginTitle: 'Iniciar Sessão Master',
    adminLoginSubtitle: 'Controlo global de paragens, validações e auditoria',
    stopTab: 'Área da Paragem',
    adminTab: 'Administrador',
    identifierPlaceholder: 'Email ou Telefone',
    passwordPlaceholder: 'Palavra-passe',
    rememberMe: 'Lembrar-me',
    forgotPassword: 'Esqueceu a senha?',
    noAccount: 'Não tem conta?',
    registerHere: 'Registar aqui',
    alreadyHaveAccount: 'Já tem conta?',
    enterHere: 'Entrar aqui',
    registerTitle: 'Registar Paragem',
    registerSubtitleSimple: 'Cadastre a sua paragem de forma simples e segura',
    stopNameLabel: 'Nome da Paragem',
    originCityLabel: 'Cidade de Localização',
    destCityLabel: 'Cidade de Destino',
    managerNameLabel: 'Nome do Responsável',
    phoneContactLabel: 'Contacto telefónico',
    confirmPasswordLabel: 'Confirmar palavra-passe',
    photoOptionalLabel: 'Fotografia da paragem (opcional)',
    choosePhotoBtn: 'Escolher Foto',
    submitOrderBtn: 'Submeter Pedido',
    acceptTermsPrefix: 'Aceito os',
    acceptTermsLink: 'termos e condições',
    acceptTermsSuffix: 'do Guiné-Go',
    termsModalTitle: 'Termos e Condições do Guiné-Go',
    termsModalBody:
      'Todos os pedidos de registo de paragem ficam inicialmente com o estado pendente (PENDING) e estão sujeitos a contacto telefónico de validação e aprovação pelo Administrador Master.',
    pendingTitle: 'Registo Pendente de Aprovação',
    pendingBadge: 'ESTADO: PENDING',
    pendingWaitNote:
      'O acesso ao painel operacional será concedido apenas após aprovação do Administrador Master.',
    goToLoginBtn: 'Ir para Entrar',
    goHomeBtn: 'Página Inicial',
    verificationNotice: 'O seu pedido será verificado antes da ativação.',
    welcomePrefix: 'Bem-vindo(a),',
    overviewMenu: 'Visão Geral',
    myStopMenu: 'Minha Paragem',
    vehiclesMenu: 'Veículos',
    voyagesMenu: 'Viagens',
    notificationsMenu: 'Notificações',
    profileMenu: 'Perfil',
    logoutMenu: 'Terminar Sessão',
    paragensMenu: 'Paragens',
    validationsMenu: 'Validações',
    settingsMenu: 'Definições',
    backBtn: 'Voltar',
  },
  fr: {
    tagline: 'Voyager est plus facile en Guinée-Bissau',
    shortTagline: 'Voyager est plus facile !',
    heroTitle: 'Connecter les Arrêts, Unir les Personnes',
    enterBtn: 'Se connecter',
    registerStopBtn: 'Enregistrer un Arrêt',
    aboutBtn: 'À propos de Guiné-Go',
    adminAccess: 'Administration',
    aboutDesc:
      'Guiné-Go organise le réseau de transport routier de Guinée-Bissau reliant Bissau, Gabú et Bafatá via deux espaces dédiés :',
    closeBtn: 'Fermer',
    stopAreaTitle: 'Espace Arrêt',
    stopAreaDesc: 'Gestion des véhicules, trajets, horaires et notifications de chaque arrêt.',
    phoneValidationTitle: 'Validation Téléphonique',
    phoneValidationDesc: 'Confirmation par appel avant approbation finale de l’arrêt.',
    masterAdminTitle: 'Administration Master',
    masterAdminDesc: 'Contrôle global, approbations, utilisateurs et journal d’audit.',
    loginTitle: 'Connexion',
    loginSubtitle: 'Accédez à votre compte pour continuer',
    adminLoginTitle: 'Connexion Master',
    adminLoginSubtitle: 'Contrôle global des arrêts, validations et audit',
    stopTab: 'Espace Arrêt',
    adminTab: 'Administrateur',
    identifierPlaceholder: 'E-mail ou Téléphone',
    passwordPlaceholder: 'Mot de passe',
    rememberMe: 'Se souvenir de moi',
    forgotPassword: 'Mot de passe oublié ?',
    noAccount: 'Pas encore de compte ?',
    registerHere: 'S’inscrire ici',
    alreadyHaveAccount: 'Déjà un compte ?',
    enterHere: 'Se connecter ici',
    registerTitle: 'Enregistrer un Arrêt',
    registerSubtitleSimple: 'Enregistrez votre arrêt simplement et en toute sécurité',
    stopNameLabel: 'Nom de l’Arrêt',
    originCityLabel: 'Ville de Localisation',
    destCityLabel: 'Ville de Destination',
    managerNameLabel: 'Nom du Responsable',
    phoneContactLabel: 'Contact téléphonique',
    confirmPasswordLabel: 'Confirmer le mot de passe',
    photoOptionalLabel: 'Photo de l’arrêt (optionnel)',
    choosePhotoBtn: 'Choisir Photo',
    submitOrderBtn: 'Soumettre la Demande',
    acceptTermsPrefix: 'J’accepte les',
    acceptTermsLink: 'termes et conditions',
    acceptTermsSuffix: 'de Guiné-Go',
    termsModalTitle: 'Termes et Conditions de Guiné-Go',
    termsModalBody:
      'Toutes les demandes d’enregistrement restent en attente (PENDING) et sont soumises à une validation téléphonique et à l’approbation de l’Administrateur Master.',
    pendingTitle: 'Demande en Attente d’Approbation',
    pendingBadge: 'STATUT : PENDING',
    pendingWaitNote:
      'L’accès au tableau de bord sera activé uniquement après approbation de l’Administrateur Master.',
    goToLoginBtn: 'Aller à la connexion',
    goHomeBtn: 'Page d’accueil',
    verificationNotice: 'Votre demande sera vérifiée avant l’activation.',
    welcomePrefix: 'Bienvenue,',
    overviewMenu: 'Vue d’ensemble',
    myStopMenu: 'Mon Arrêt',
    vehiclesMenu: 'Véhicules',
    voyagesMenu: 'Trajets',
    notificationsMenu: 'Notifications',
    profileMenu: 'Profil',
    logoutMenu: 'Déconnexion',
    paragensMenu: 'Arrêts',
    validationsMenu: 'Validations',
    settingsMenu: 'Paramètres',
    backBtn: 'Retour',
  },
  en: {
    tagline: 'Traveling is easier in Guinea-Bissau',
    shortTagline: 'Travel made easier!',
    heroTitle: 'Connecting Stops, Uniting People',
    enterBtn: 'Sign In',
    registerStopBtn: 'Register Stop',
    aboutBtn: 'About Guiné-Go',
    adminAccess: 'Administration',
    aboutDesc:
      'Guiné-Go organizes Guinea-Bissau’s intercity road transport network connecting Bissau, Gabú, and Bafatá through two dedicated areas:',
    closeBtn: 'Close',
    stopAreaTitle: 'Stop Area',
    stopAreaDesc: 'Manage vehicles, trips, schedules, and notifications for each stop.',
    phoneValidationTitle: 'Phone Validation',
    phoneValidationDesc: 'Phone confirmation call prior to final stop approval.',
    masterAdminTitle: 'Master Admin',
    masterAdminDesc: 'Global oversight, approvals, users, and audit history.',
    loginTitle: 'Sign In',
    loginSubtitle: 'Sign in to your account to continue',
    adminLoginTitle: 'Master Admin Sign In',
    adminLoginSubtitle: 'Global control of stops, validations, and auditing',
    stopTab: 'Stop Area',
    adminTab: 'Administrator',
    identifierPlaceholder: 'Email or Phone',
    passwordPlaceholder: 'Password',
    rememberMe: 'Remember me',
    forgotPassword: 'Forgot password?',
    noAccount: 'Don’t have an account?',
    registerHere: 'Register here',
    alreadyHaveAccount: 'Already have an account?',
    enterHere: 'Sign in here',
    registerTitle: 'Register Stop',
    registerSubtitleSimple: 'Register your transport stop simply and securely',
    stopNameLabel: 'Stop Name',
    originCityLabel: 'Location City',
    destCityLabel: 'Destination City',
    managerNameLabel: 'Manager Name',
    phoneContactLabel: 'Phone Contact',
    confirmPasswordLabel: 'Confirm Password',
    photoOptionalLabel: 'Stop photo (optional)',
    choosePhotoBtn: 'Choose Photo',
    submitOrderBtn: 'Submit Request',
    acceptTermsPrefix: 'I accept the',
    acceptTermsLink: 'terms and conditions',
    acceptTermsSuffix: 'of Guiné-Go',
    termsModalTitle: 'Guiné-Go Terms and Conditions',
    termsModalBody:
      'Every stop registration request starts in PENDING status and requires phone confirmation and Master Admin approval before activation.',
    pendingTitle: 'Registration Pending Approval',
    pendingBadge: 'STATUS: PENDING',
    pendingWaitNote:
      'Access to the operational dashboard will only be granted after Master Admin approval.',
    goToLoginBtn: 'Go to Sign In',
    goHomeBtn: 'Home Page',
    verificationNotice: 'Your request will be verified before activation.',
    welcomePrefix: 'Welcome,',
    overviewMenu: 'Overview',
    myStopMenu: 'My Stop',
    vehiclesMenu: 'Vehicles',
    voyagesMenu: 'Trips',
    notificationsMenu: 'Notifications',
    profileMenu: 'Profile',
    logoutMenu: 'Sign Out',
    paragensMenu: 'Stops',
    validationsMenu: 'Validations',
    settingsMenu: 'Settings',
    backBtn: 'Back',
  },
  es: {
    tagline: 'Viajar es más fácil en Guinea-Bisáu',
    shortTagline: '¡Viajar es más fácil!',
    heroTitle: 'Conectando Paradas, Uniendo Personas',
    enterBtn: 'Entrar',
    registerStopBtn: 'Registrar Parada',
    aboutBtn: 'Sobre Guiné-Go',
    adminAccess: 'Administración',
    aboutDesc:
      'Guiné-Go organiza la red de transporte por carretera de Guinea-Bisáu conectando Bisáu, Gabú y Bafatá mediante dos áreas dedicadas:',
    closeBtn: 'Cerrar',
    stopAreaTitle: 'Área de Parada',
    stopAreaDesc: 'Gestión de vehículos, viajes, horarios y notificaciones de cada parada.',
    phoneValidationTitle: 'Validación Telefónica',
    phoneValidationDesc: 'Confirmación por llamada antes de la aprobación final de la parada.',
    masterAdminTitle: 'Administración Master',
    masterAdminDesc: 'Control global, aprobaciones, usuarios e historial de auditoría.',
    loginTitle: 'Iniciar Sesión',
    loginSubtitle: 'Accede a tu cuenta para continuar',
    adminLoginTitle: 'Iniciar Sesión Master',
    adminLoginSubtitle: 'Control global de paradas, validaciones y auditoría',
    stopTab: 'Área de Parada',
    adminTab: 'Administrador',
    identifierPlaceholder: 'Correo o Teléfono',
    passwordPlaceholder: 'Contraseña',
    rememberMe: 'Recordarme',
    forgotPassword: '¿Olvidaste tu contraseña?',
    noAccount: '¿No tienes cuenta?',
    registerHere: 'Regístrate aquí',
    alreadyHaveAccount: '¿Ya tienes cuenta?',
    enterHere: 'Entrar aquí',
    registerTitle: 'Registrar Parada',
    registerSubtitleSimple: 'Registra tu parada de forma simple y segura',
    stopNameLabel: 'Nombre de la Parada',
    originCityLabel: 'Ciudad de Ubicación',
    destCityLabel: 'Ciudad de Destino',
    managerNameLabel: 'Nombre del Responsable',
    phoneContactLabel: 'Contacto telefónico',
    confirmPasswordLabel: 'Confirmar contraseña',
    photoOptionalLabel: 'Fotografía de la parada (opcional)',
    choosePhotoBtn: 'Elegir Foto',
    submitOrderBtn: 'Enviar Solicitud',
    acceptTermsPrefix: 'Acepto los',
    acceptTermsLink: 'términos y condiciones',
    acceptTermsSuffix: 'de Guiné-Go',
    termsModalTitle: 'Términos y Condiciones de Guiné-Go',
    termsModalBody:
      'Todas las solicitudes permanecen inicialmente en estado PENDING y requieren confirmación telefónica y aprobación del Administrador Master.',
    pendingTitle: 'Registro Pendiente de Aprobación',
    pendingBadge: 'ESTADO: PENDING',
    pendingWaitNote:
      'El acceso al panel operativo solo se concederá tras la aprobación del Administrador Master.',
    goToLoginBtn: 'Ir a Entrar',
    goHomeBtn: 'Página Inicial',
    verificationNotice: 'Tu solicitud será verificada antes de la activación.',
    welcomePrefix: 'Bienvenido(a),',
    overviewMenu: 'Resumen',
    myStopMenu: 'Mi Parada',
    vehiclesMenu: 'Vehículos',
    voyagesMenu: 'Viajes',
    notificationsMenu: 'Notificaciones',
    profileMenu: 'Perfil',
    logoutMenu: 'Cerrar Sesión',
    paragensMenu: 'Paradas',
    validationsMenu: 'Validaciones',
    settingsMenu: 'Ajustes',
    backBtn: 'Volver',
  },
  zh: {
    tagline: '在几内亚比绍出行更轻松',
    shortTagline: '出行更轻松！',
    heroTitle: '连接车站，连接你我',
    enterBtn: '登录',
    registerStopBtn: '注册车站',
    aboutBtn: '关于 Guiné-Go',
    adminAccess: '管理后台',
    aboutDesc:
      'Guiné-Go 统筹几内亚比绍的城际公路客运网络，连接比绍、加布与巴法塔，设有两大专属功能区：',
    closeBtn: '关闭',
    stopAreaTitle: '车站管理区',
    stopAreaDesc: '管理每个车站的车辆、班次、时刻表与通知。',
    phoneValidationTitle: '电话核验',
    phoneValidationDesc: '车站最终获批前需通过电话核实确认。',
    masterAdminTitle: '总管理员',
    masterAdminDesc: '平台全局控制、审批、用户与审计日志。',
    loginTitle: '登录账号',
    loginSubtitle: '登录您的账号以继续',
    adminLoginTitle: '总管理员登录',
    adminLoginSubtitle: '车站审批、电话核验与审计全局管理',
    stopTab: '车站管理区',
    adminTab: '总管理员',
    identifierPlaceholder: '邮箱或电话号码',
    passwordPlaceholder: '密码',
    rememberMe: '记住我',
    forgotPassword: '忘记密码？',
    noAccount: '还没有账号？',
    registerHere: '在此注册',
    alreadyHaveAccount: '已有账号？',
    enterHere: '在此登录',
    registerTitle: '注册车站',
    registerSubtitleSimple: '简单安全地登记您的客运车站',
    stopNameLabel: '车站名称',
    originCityLabel: '所在城市',
    destCityLabel: '目的城市',
    managerNameLabel: '负责人姓名',
    phoneContactLabel: '联系电话',
    confirmPasswordLabel: '确认密码',
    photoOptionalLabel: '车站照片（可选）',
    choosePhotoBtn: '选择照片',
    submitOrderBtn: '提交申请',
    acceptTermsPrefix: '我同意 Guiné-Go 的',
    acceptTermsLink: '条款与条件',
    acceptTermsSuffix: '',
    termsModalTitle: 'Guiné-Go 服务条款',
    termsModalBody:
      '所有车站注册申请均以 PENDING 状态提交，需经电话核验并由总管理员审批通过后方可启用。',
    pendingTitle: '注册待审批',
    pendingBadge: '状态: PENDING',
    pendingWaitNote: '只有在总管理员审批通过后，才能进入车站运营面板。',
    goToLoginBtn: '前往登录',
    goHomeBtn: '返回首页',
    verificationNotice: '您的申请将在激活前经过人工核验。',
    welcomePrefix: '欢迎，',
    overviewMenu: '总览',
    myStopMenu: '我的车站',
    vehiclesMenu: '车辆管理',
    voyagesMenu: '班次管理',
    notificationsMenu: '通知',
    profileMenu: '个人资料',
    logoutMenu: '退出登录',
    paragensMenu: '车站',
    validationsMenu: '电话核验',
    settingsMenu: '设置',
    backBtn: '返回',
  },
  ar: {
    tagline: 'السفر أسهل في غينيا بيساو',
    shortTagline: 'السفر أسهل!',
    heroTitle: 'نربط المحطات، نوحد الناس',
    enterBtn: 'دخول',
    registerStopBtn: 'تسجيل محطة',
    aboutBtn: 'حول Guiné-Go',
    adminAccess: 'الإدارة',
    aboutDesc:
      'ينظم Guiné-Go شبكة النقل البري في غينيا بيساو التي تربط بيساو وغابو وبافاتا عبر قسمين مخصصين:',
    closeBtn: 'إغلاق',
    stopAreaTitle: 'منطقة المحطة',
    stopAreaDesc: 'إدارة المركبات والرحلات والمواعيد والإشعارات لكل محطة.',
    phoneValidationTitle: 'التحقق الهاتفي',
    phoneValidationDesc: 'تأكيد عبر مكالمة هاتفية قبل الموافقة النهائية على المحطة.',
    masterAdminTitle: 'المدير العام',
    masterAdminDesc: 'التحكم العام والموافقات والمستخدمون وسجل التدقيق.',
    loginTitle: 'تسجيل الدخول',
    loginSubtitle: 'قم بتسجيل الدخول للمتابعة',
    adminLoginTitle: 'دخول المدير العام',
    adminLoginSubtitle: 'التحكم العام بالمحطات والتحقق والتدقيق',
    stopTab: 'منطقة المحطة',
    adminTab: 'المدير العام',
    identifierPlaceholder: 'البريد الإلكتروني أو الهاتف',
    passwordPlaceholder: 'كلمة المرور',
    rememberMe: 'تذكرني',
    forgotPassword: 'نسيت كلمة المرور؟',
    noAccount: 'ليس لديك حساب؟',
    registerHere: 'سجّل هنا',
    alreadyHaveAccount: 'لديك حساب بالفعل؟',
    enterHere: 'سجّل الدخول هنا',
    registerTitle: 'تسجيل محطة',
    registerSubtitleSimple: 'سجّل محطتك بطريقة بسيطة وآمنة',
    stopNameLabel: 'اسم المحطة',
    originCityLabel: 'مدينة الموقع',
    destCityLabel: 'مدينة الوجهة',
    managerNameLabel: 'اسم المسؤول',
    phoneContactLabel: 'رقم الهاتف',
    confirmPasswordLabel: 'تأكيد كلمة المرور',
    photoOptionalLabel: 'صورة المحطة (اختياري)',
    choosePhotoBtn: 'اختيار صورة',
    submitOrderBtn: 'إرسال الطلب',
    acceptTermsPrefix: 'أوافق على',
    acceptTermsLink: 'الشروط والأحكام',
    acceptTermsSuffix: 'الخاصة بـ Guiné-Go',
    termsModalTitle: 'شروط وأحكام Guiné-Go',
    termsModalBody:
      'تبقى جميع طلبات تسجيل المحطات في حالة PENDING وتخضع للتحقق الهاتفي وموافقة المدير العام قبل التفعيل.',
    pendingTitle: 'الطلب قيد انتظار الموافقة',
    pendingBadge: 'الحالة: PENDING',
    pendingWaitNote: 'سيتم تفعيل لوحة التحكم فقط بعد موافقة المدير العام.',
    goToLoginBtn: 'الانتقال إلى الدخول',
    goHomeBtn: 'الصفحة الرئيسية',
    verificationNotice: 'سيتم التحقق من طلبك قبل التفعيل.',
    welcomePrefix: 'مرحباً،',
    overviewMenu: 'نظرة عامة',
    myStopMenu: 'محطتي',
    vehiclesMenu: 'المركبات',
    voyagesMenu: 'الرحلات',
    notificationsMenu: 'الإشعارات',
    profileMenu: 'الملف الشخصي',
    logoutMenu: 'تسجيل الخروج',
    paragensMenu: 'المحطات',
    validationsMenu: 'التحقق الهاتفي',
    settingsMenu: 'الإعدادات',
    backBtn: 'رجوع',
  },
};

interface LanguageContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationStrings;
  isRtl: boolean;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<AppLanguage>('pt');
  const currentOption =
    APP_LANGUAGES.find((item) => item.code === language) ?? APP_LANGUAGES[0];
  const isRtl = Boolean(currentOption.rtl);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = isRtl ? 'rtl' : 'ltr';
  }, [language, isRtl]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t: TRANSLATIONS[language],
        isRtl,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: 'pt',
      setLanguage: () => {},
      t: TRANSLATIONS.pt,
      isRtl: false,
    };
  }
  return ctx;
}
