import 'package:flutter/widgets.dart';

enum AppLanguage {
  pt('pt', 'Português', 'PT', TextDirection.ltr),
  fr('fr', 'Français', 'FR', TextDirection.ltr),
  en('en', 'English', 'EN', TextDirection.ltr),
  es('es', 'Español', 'ES', TextDirection.ltr),
  zh('zh', '中文 (普通话)', 'ZH', TextDirection.ltr),
  ar('ar', 'العربية', 'AR', TextDirection.rtl);

  const AppLanguage(this.code, this.nativeName, this.shortCode, this.direction);
  final String code;
  final String nativeName;
  final String shortCode;
  final TextDirection direction;
}

class AppStrings {
  const AppStrings({
    required this.tagline,
    required this.heroTitle,
    required this.enterBtn,
    required this.registerStopBtn,
    required this.aboutBtn,
    required this.closeBtn,
    required this.aboutDesc,
    required this.pendingNotice,
    required this.registerTitle,
    required this.registerSubtitleSimple,
    required this.stopNameLabel,
    required this.originCityLabel,
    required this.destCityLabel,
    required this.managerNameLabel,
    required this.phoneContactLabel,
    required this.passwordLabel,
    required this.confirmPasswordLabel,
    required this.photoOptionalLabel,
    required this.choosePhotoBtn,
    required this.submitOrderBtn,
    required this.acceptTermsPrefix,
    required this.acceptTermsLink,
    required this.acceptTermsSuffix,
    required this.termsModalTitle,
    required this.termsModalBody,
    required this.alreadyHaveAccount,
    required this.enterHere,
    required this.verificationNotice,
  });

  final String tagline;
  final String heroTitle;
  final String enterBtn;
  final String registerStopBtn;
  final String aboutBtn;
  final String closeBtn;
  final String aboutDesc;
  final String pendingNotice;
  final String registerTitle;
  final String registerSubtitleSimple;
  final String stopNameLabel;
  final String originCityLabel;
  final String destCityLabel;
  final String managerNameLabel;
  final String phoneContactLabel;
  final String passwordLabel;
  final String confirmPasswordLabel;
  final String photoOptionalLabel;
  final String choosePhotoBtn;
  final String submitOrderBtn;
  final String acceptTermsPrefix;
  final String acceptTermsLink;
  final String acceptTermsSuffix;
  final String termsModalTitle;
  final String termsModalBody;
  final String alreadyHaveAccount;
  final String enterHere;
  final String verificationNotice;

  static AppStrings of(AppLanguage lang) {
    return switch (lang) {
      AppLanguage.pt => const AppStrings(
          tagline: 'Viajar é mais fácil na Guiné-Bissau',
          heroTitle: 'Conectando Paragens,\nUnindo Pessoas',
          enterBtn: 'Entrar',
          registerStopBtn: 'Registar Paragem',
          aboutBtn: 'Sobre o Guiné-Go',
          closeBtn: 'Fechar',
          aboutDesc:
              'O Guiné-Go é a plataforma oficial de gestão operacional de paragens interurbanas, veículos e partidas para a Guiné-Bissau (Bissau, Gabú e Bafatá).',
          pendingNotice:
              'Cada pedido de paragem fica com estado pendente até verificação telefónica e aprovação pelo Administrador Master.',
          registerTitle: 'Registar Paragem',
          registerSubtitleSimple:
              'Cadastre a sua paragem de forma simples e segura',
          stopNameLabel: 'Nome da Paragem',
          originCityLabel: 'Cidade de Localização',
          destCityLabel: 'Cidade de Destino',
          managerNameLabel: 'Nome do Responsável',
          phoneContactLabel: 'Contacto telefónico',
          passwordLabel: 'Palavra-passe',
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
          alreadyHaveAccount: 'Já tem conta?',
          enterHere: 'Entrar aqui',
          verificationNotice:
              'O seu pedido será verificado antes da ativação.',
        ),
      AppLanguage.fr => const AppStrings(
          tagline: 'Voyager est plus facile en Guinée-Bissau',
          heroTitle: 'Connecter les Arrêts,\nUnir les Personnes',
          enterBtn: 'Se connecter',
          registerStopBtn: 'Enregistrer un Arrêt',
          aboutBtn: 'À propos de Guiné-Go',
          closeBtn: 'Fermer',
          aboutDesc:
              'Guiné-Go est la plateforme officielle de gestion des arrêts interurbains, véhicules et départs en Guinée-Bissau (Bissau, Gabú et Bafatá).',
          pendingNotice:
              'Chaque demande reste en attente jusqu’à validation téléphonique et approbation par l’Administrateur Master.',
          registerTitle: 'Enregistrer un Arrêt',
          registerSubtitleSimple:
              'Enregistrez votre arrêt simplement et en toute sécurité',
          stopNameLabel: 'Nom de l’Arrêt',
          originCityLabel: 'Ville de Localisation',
          destCityLabel: 'Ville de Destination',
          managerNameLabel: 'Nom du Responsable',
          phoneContactLabel: 'Contact téléphonique',
          passwordLabel: 'Mot de passe',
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
          alreadyHaveAccount: 'Déjà un compte ?',
          enterHere: 'Se connecter ici',
          verificationNotice:
              'Votre demande sera vérifiée avant l’activation.',
        ),
      AppLanguage.en => const AppStrings(
          tagline: 'Traveling is easier in Guinea-Bissau',
          heroTitle: 'Connecting Stops,\nUniting People',
          enterBtn: 'Sign In',
          registerStopBtn: 'Register Stop',
          aboutBtn: 'About Guiné-Go',
          closeBtn: 'Close',
          aboutDesc:
              'Guiné-Go is the official operational platform managing intercity stops, vehicles, and departures in Guinea-Bissau (Bissau, Gabú, and Bafatá).',
          pendingNotice:
              'Every stop request remains pending until phone verification and approval by the Master Administrator.',
          registerTitle: 'Register Stop',
          registerSubtitleSimple:
              'Register your transport stop simply and securely',
          stopNameLabel: 'Stop Name',
          originCityLabel: 'Location City',
          destCityLabel: 'Destination City',
          managerNameLabel: 'Manager Name',
          phoneContactLabel: 'Phone Contact',
          passwordLabel: 'Password',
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
          alreadyHaveAccount: 'Already have an account?',
          enterHere: 'Sign in here',
          verificationNotice:
              'Your request will be verified before activation.',
        ),
      AppLanguage.es => const AppStrings(
          tagline: 'Viajar es más fácil en Guinea-Bisáu',
          heroTitle: 'Conectando Paradas,\nUniendo Personas',
          enterBtn: 'Entrar',
          registerStopBtn: 'Registrar Parada',
          aboutBtn: 'Sobre Guiné-Go',
          closeBtn: 'Cerrar',
          aboutDesc:
              'Guiné-Go es la plataforma oficial de gestión operativa de paradas interurbanas, vehículos y salidas en Guinea-Bisáu (Bisáu, Gabú y Bafatá).',
          pendingNotice:
              'Cada solicitud queda pendiente hasta verificación telefónica y aprobación del Administrador Master.',
          registerTitle: 'Registrar Parada',
          registerSubtitleSimple:
              'Registra tu parada de forma simple y segura',
          stopNameLabel: 'Nombre de la Parada',
          originCityLabel: 'Ciudad de Ubicación',
          destCityLabel: 'Ciudad de Destino',
          managerNameLabel: 'Nombre del Responsable',
          phoneContactLabel: 'Contacto telefónico',
          passwordLabel: 'Contraseña',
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
          alreadyHaveAccount: '¿Ya tienes cuenta?',
          enterHere: 'Entrar aquí',
          verificationNotice:
              'Tu solicitud será verificada antes de la activación.',
        ),
      AppLanguage.zh => const AppStrings(
          tagline: '在几内亚比绍出行更轻松',
          heroTitle: '连接车站，\n连接你我',
          enterBtn: '登录',
          registerStopBtn: '注册车站',
          aboutBtn: '关于 Guiné-Go',
          closeBtn: '关闭',
          aboutDesc:
              'Guiné-Go 是几内亚比绍（比绍、加布与巴法塔）城际客运车站、车辆与班次管理的官方运营平台。',
          pendingNotice:
              '所有车站注册申请均需经总管理员电话核实并审批通过后方可启用。',
          registerTitle: '注册车站',
          registerSubtitleSimple: '简单安全地登记您的客运车站',
          stopNameLabel: '车站名称',
          originCityLabel: '所在城市',
          destCityLabel: '目的城市',
          managerNameLabel: '负责人姓名',
          phoneContactLabel: '联系电话',
          passwordLabel: '密码',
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
          alreadyHaveAccount: '已有账号？',
          enterHere: '在此登录',
          verificationNotice: '您的申请将在激活前经过人工核验。',
        ),
      AppLanguage.ar => const AppStrings(
          tagline: 'السفر أسهل في غينيا بيساو',
          heroTitle: 'نربط المحطات،\nنوحد الناس',
          enterBtn: 'دخول',
          registerStopBtn: 'تسجيل محطة',
          aboutBtn: 'حول Guiné-Go',
          closeBtn: 'إغلاق',
          aboutDesc:
              'Guiné-Go هي المنصة الرسمية لإدارة المحطات والمركبات والرحلات بين المدن في غينيا بيساو (بيساو وغابو وبافاتا).',
          pendingNotice:
              'يبقى كل طلب تسجيل قيد الانتظار حتى التحقق الهاتفي وموافقة المدير العام.',
          registerTitle: 'تسجيل محطة',
          registerSubtitleSimple: 'سجّل محطتك بطريقة بسيطة وآمنة',
          stopNameLabel: 'اسم المحطة',
          originCityLabel: 'مدينة الموقع',
          destCityLabel: 'مدينة الوجهة',
          managerNameLabel: 'اسم المسؤول',
          phoneContactLabel: 'رقم الهاتف',
          passwordLabel: 'كلمة المرور',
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
          alreadyHaveAccount: 'لديك حساب بالفعل؟',
          enterHere: 'سجّل الدخول هنا',
          verificationNotice: 'سيتم التحقق من طلبك قبل التفعيل.',
        ),
    };
  }
}
