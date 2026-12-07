import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../../core/constants/app_cities.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/i18n/app_localizations.dart';
import '../../../core/widgets/guine_go_brand.dart';
import '../../../data/repositories/guine_go_repository.dart';
import '../../../models/paragem_model.dart';

/// Formulário único de registo da paragem fiel ao modelo visual anexado
/// e com os 8 campos exatos solicitados (sem campo de bairro):
/// 1. Nome da Paragem
/// 2. Cidade de Localização
/// 3. Cidade de Destino
/// 4. Nome do Responsável
/// 5. Contacto telefónico
/// 6. Palavra-passe
/// 7. Confirmar palavra-passe
/// 8. Fotografia da paragem (opcional)
class RegisterParagemPage extends StatefulWidget {
  const RegisterParagemPage({
    super.key,
    required this.repository,
    required this.language,
    required this.onLanguageChanged,
    required this.onBack,
    required this.onSubmittedPending,
    this.onGoLogin,
  });

  final GuineGoRepository repository;
  final AppLanguage language;
  final ValueChanged<AppLanguage> onLanguageChanged;
  final VoidCallback onBack;
  final void Function(ParagemModel paragem) onSubmittedPending;
  final VoidCallback? onGoLogin;

  @override
  State<RegisterParagemPage> createState() => _RegisterParagemPageState();
}

class _RegisterParagemPageState extends State<RegisterParagemPage> {
  final _nomeController = TextEditingController();
  final _responsavelController = TextEditingController();
  final _telefoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  String? _cidadeOrigem;
  String? _cidadeDestino;
  bool _obscurePassword = true;
  bool _whatsappEnabled = true;
  bool _acceptedTerms = true;
  bool _showBellNotice = false;
  Uint8List? _fotoBytes;
  String? _fotoNome;
  bool _submitting = false;
  String? _error;

  @override
  void dispose() {
    _nomeController.dispose();
    _responsavelController.dispose();
    _telefoneController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _pickPhoto() async {
    final picker = ImagePicker();
    final file = await picker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 1200,
      imageQuality: 85,
    );
    if (file == null) return;
    final bytes = await file.readAsBytes();
    setState(() {
      _fotoBytes = bytes;
      _fotoNome = file.name;
    });
  }

  bool _validateForm() {
    if (_nomeController.text.trim().length < 3) {
      setState(
        () => _error = 'Indique o Nome da Paragem (mínimo 3 caracteres).',
      );
      return false;
    }
    if (_cidadeOrigem == null) {
      setState(() => _error = 'Selecione a Cidade de Localização.');
      return false;
    }
    if (_cidadeDestino == null) {
      setState(() => _error = 'Selecione a Cidade de Destino.');
      return false;
    }
    if (_cidadeOrigem == _cidadeDestino) {
      setState(
        () => _error =
            'A Cidade de Destino deve ser diferente da Cidade de Localização.',
      );
      return false;
    }
    if (_responsavelController.text.trim().length < 3) {
      setState(
        () => _error = 'Indique o Nome do Responsável (mínimo 3 caracteres).',
      );
      return false;
    }
    final cleanPhone =
        _telefoneController.text.replaceAll(RegExp(r'[\s\-().]'), '').trim();
    if (!RegExp(r'^\+?\d{7,15}$').hasMatch(cleanPhone)) {
      setState(
        () => _error = 'Indique um Contacto telefónico válido (7 a 15 dígitos).',
      );
      return false;
    }
    if (_passwordController.text.length < 6) {
      setState(
        () => _error = 'A palavra-passe deve ter pelo menos 6 caracteres.',
      );
      return false;
    }
    if (_passwordController.text != _confirmPasswordController.text) {
      setState(
        () => _error = 'A confirmação da palavra-passe não coincide.',
      );
      return false;
    }
    if (!_acceptedTerms) {
      setState(
        () => _error = 'Aceite os termos e condições do Guiné-Go para continuar.',
      );
      return false;
    }
    setState(() => _error = null);
    return true;
  }

  Future<void> _submit() async {
    if (!_validateForm()) return;

    setState(() {
      _submitting = true;
      _error = null;
    });

    try {
      final paragem = await widget.repository.registerParagem(
        nome: _nomeController.text.trim(),
        cidadeOrigem: _cidadeOrigem!,
        cidadeDestino: _cidadeDestino!,
        responsavelNome: _responsavelController.text.trim(),
        telefone: _telefoneController.text.trim(),
        password: _passwordController.text,
        fotoBytes: _fotoBytes,
        fotoExtensao: _fotoNome?.split('.').last,
      );
      if (mounted) widget.onSubmittedPending(paragem);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) setState(() => _submitting = false);
    }
  }

  void _openTermsDialog(AppStrings strings) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: Text(
          strings.termsModalTitle,
          style: const TextStyle(
            color: AppColors.primaryDark,
            fontWeight: FontWeight.w800,
          ),
        ),
        content: Text(
          strings.termsModalBody,
          style: const TextStyle(fontSize: 14, height: 1.45),
        ),
        actions: [
          ElevatedButton(
            onPressed: () {
              setState(() => _acceptedTerms = true);
              Navigator.of(ctx).pop();
            },
            child: Text(strings.closeBtn),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final strings = AppStrings.of(widget.language);
    final destinationOptions =
        AppCities.iniciais.where((c) => c != _cidadeOrigem).toList();

    return Scaffold(
      backgroundColor: AppColors.background,
      body: Column(
        children: [
          // Cabeçalho curvo verde + faixa panorâmica com o logotipo oficial fixo
          Container(
            color: Colors.white,
            child: Column(
              children: [
                CurvedGreenHeader(
                  title: 'Guiné-Go',
                  leading: GestureDetector(
                    onTap: widget.onBack,
                    child: Container(
                      width: 38,
                      height: 38,
                      decoration: const BoxDecoration(
                        color: Colors.white,
                        shape: BoxShape.circle,
                      ),
                      child: const Icon(
                        Icons.chevron_left_rounded,
                        color: AppColors.primaryDark,
                        size: 26,
                      ),
                    ),
                  ),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    mainAxisAlignment: MainAxisAlignment.end,
                    children: [
                      GuineaBissauFlagLanguageSelector(
                        language: widget.language,
                        onChanged: widget.onLanguageChanged,
                      ),
                      const SizedBox(width: 4),
                      GestureDetector(
                        onTap: () =>
                            setState(() => _showBellNotice = !_showBellNotice),
                        child: Stack(
                          clipBehavior: Clip.none,
                          children: [
                            const Padding(
                              padding: EdgeInsets.all(6),
                              child: Icon(
                                Icons.notifications_none_rounded,
                                color: Colors.white,
                                size: 22,
                              ),
                            ),
                            Positioned(
                              top: 2,
                              right: 2,
                              child: Container(
                                width: 15,
                                height: 15,
                                alignment: Alignment.center,
                                decoration: const BoxDecoration(
                                  color: AppColors.flagRed,
                                  shape: BoxShape.circle,
                                ),
                                child: const Text(
                                  '1',
                                  style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 9,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                  decoration: const BoxDecoration(
                    gradient: LinearGradient(
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                      colors: [Color(0xFFEAF4FB), Colors.white],
                    ),
                  ),
                  child: Center(
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 540),
                      child: Row(
                        children: [
                          const GuineGoBusEmblem(width: 68),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                RichText(
                                  text: const TextSpan(
                                    style: TextStyle(
                                      fontSize: 22,
                                      fontWeight: FontWeight.w900,
                                      fontStyle: FontStyle.italic,
                                    ),
                                    children: [
                                      TextSpan(
                                        text: 'Guiné-',
                                        style: TextStyle(
                                          color: AppColors.primaryDark,
                                        ),
                                      ),
                                      TextSpan(
                                        text: 'Go',
                                        style: TextStyle(
                                          color: AppColors.textPrimary,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Text(
                                  strings.tagline,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontSize: 10.5,
                                    fontWeight: FontWeight.w700,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 10),
                          ClipRRect(
                            borderRadius: BorderRadius.circular(14),
                            child: SizedBox(
                              width: 120,
                              height: 76,
                              child: Stack(
                                fit: StackFit.expand,
                                children: [
                                  Image.asset(
                                    'assets/images/hero_bissau.jpg',
                                    fit: BoxFit.cover,
                                  ),
                                  const Positioned(
                                    left: 0,
                                    right: 0,
                                    bottom: 0,
                                    child: GuineGoFlagRibbonBottom(),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),

          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 540),
                  child: Column(
                    children: [
                      if (_showBellNotice) ...[
                        Container(
                          width: double.infinity,
                          margin: const EdgeInsets.only(bottom: 12),
                          padding: const EdgeInsets.symmetric(
                            horizontal: 14,
                            vertical: 10,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.surfaceTint,
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                              color: AppColors.primary.withValues(alpha: 0.25),
                            ),
                          ),
                          child: Text(
                            strings.verificationNotice,
                            style: const TextStyle(
                              fontSize: 12.5,
                              fontWeight: FontWeight.w600,
                              color: AppColors.primaryDark,
                            ),
                          ),
                        ),
                      ],

                      // Cartão único com os 8 campos exatos do modelo visual anexado
                      Container(
                        padding: const EdgeInsets.fromLTRB(18, 22, 18, 20),
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(24),
                          border: Border.all(color: AppColors.border),
                          boxShadow: [
                            BoxShadow(
                              color: Colors.black.withValues(alpha: 0.04),
                              blurRadius: 16,
                              offset: const Offset(0, 6),
                            ),
                          ],
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Cabeçalho do cartão
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                Container(
                                  width: 44,
                                  height: 44,
                                  decoration: const BoxDecoration(
                                    shape: BoxShape.circle,
                                    gradient: LinearGradient(
                                      colors: [
                                        AppColors.primary,
                                        AppColors.primaryLight,
                                      ],
                                    ),
                                  ),
                                  child: const Icon(
                                    Icons.storefront_rounded,
                                    color: Colors.white,
                                    size: 24,
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Flexible(
                                  child: Text(
                                    strings.registerTitle,
                                    style: const TextStyle(
                                      fontSize: 22,
                                      fontWeight: FontWeight.w900,
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              strings.registerSubtitleSimple,
                              textAlign: TextAlign.center,
                              style: const TextStyle(
                                fontSize: 12.5,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            const SizedBox(height: 16),

                            if (_error != null) ...[
                              Container(
                                padding: const EdgeInsets.all(12),
                                decoration: BoxDecoration(
                                  color: AppColors.danger.withValues(alpha: 0.08),
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(
                                    color: AppColors.danger
                                        .withValues(alpha: 0.25),
                                  ),
                                ),
                                child: Text(
                                  _error!,
                                  style: const TextStyle(
                                    color: AppColors.danger,
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                  ),
                                ),
                              ),
                              const SizedBox(height: 12),
                            ],

                            // 1. Nome da Paragem
                            TextFormField(
                              controller: _nomeController,
                              decoration: InputDecoration(
                                hintText: '${strings.stopNameLabel} *',
                                prefixIcon: const Icon(
                                  Icons.storefront_outlined,
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                            const SizedBox(height: 11),

                            // 2. Cidade de Localização
                            DropdownButtonFormField<String>(
                              value: _cidadeOrigem,
                              decoration: InputDecoration(
                                hintText: '${strings.originCityLabel} *',
                                prefixIcon: const Icon(
                                  Icons.location_on_outlined,
                                  color: AppColors.primary,
                                ),
                                suffixIcon: const Icon(
                                  Icons.map_outlined,
                                  color: AppColors.primary,
                                  size: 20,
                                ),
                              ),
                              items: AppCities.iniciais
                                  .map(
                                    (c) => DropdownMenuItem(
                                      value: c,
                                      child: Text(c),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) {
                                setState(() {
                                  _cidadeOrigem = v;
                                  if (_cidadeDestino == v) {
                                    _cidadeDestino = null;
                                  }
                                });
                              },
                            ),
                            const SizedBox(height: 11),

                            // 3. Cidade de Destino
                            DropdownButtonFormField<String>(
                              value: destinationOptions.contains(_cidadeDestino)
                                  ? _cidadeDestino
                                  : null,
                              decoration: InputDecoration(
                                hintText: '${strings.destCityLabel} *',
                                prefixIcon: const Icon(
                                  Icons.navigation_outlined,
                                  color: AppColors.primary,
                                ),
                              ),
                              items: destinationOptions
                                  .map(
                                    (c) => DropdownMenuItem(
                                      value: c,
                                      child: Text(c),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (v) =>
                                  setState(() => _cidadeDestino = v),
                            ),
                            const SizedBox(height: 11),

                            // 4. Nome do Responsável
                            TextFormField(
                              controller: _responsavelController,
                              decoration: InputDecoration(
                                hintText: '${strings.managerNameLabel} *',
                                prefixIcon: const Icon(
                                  Icons.person_outline_rounded,
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                            const SizedBox(height: 11),

                            // 5. Contacto telefónico + badge WhatsApp
                            Row(
                              crossAxisAlignment: CrossAxisAlignment.center,
                              children: [
                                Expanded(
                                  child: TextFormField(
                                    controller: _telefoneController,
                                    keyboardType: TextInputType.phone,
                                    decoration: InputDecoration(
                                      hintText:
                                          '${strings.phoneContactLabel} * (+245...)',
                                      prefixIcon: const Icon(
                                        Icons.phone_outlined,
                                        color: AppColors.primary,
                                      ),
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 8),
                                InkWell(
                                  borderRadius: BorderRadius.circular(14),
                                  onTap: () => setState(
                                    () => _whatsappEnabled = !_whatsappEnabled,
                                  ),
                                  child: Container(
                                    height: 50,
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 12,
                                    ),
                                    decoration: BoxDecoration(
                                      color: _whatsappEnabled
                                          ? AppColors.primary
                                          : AppColors.inputFill,
                                      borderRadius: BorderRadius.circular(14),
                                      border: Border.all(
                                        color: _whatsappEnabled
                                            ? AppColors.primaryDark
                                            : AppColors.border,
                                      ),
                                    ),
                                    child: Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(
                                          Icons.chat_bubble_outline_rounded,
                                          size: 16,
                                          color: _whatsappEnabled
                                              ? Colors.white
                                              : AppColors.textSecondary,
                                        ),
                                        const SizedBox(width: 5),
                                        Text(
                                          'WhatsApp',
                                          style: TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w700,
                                            color: _whatsappEnabled
                                                ? Colors.white
                                                : AppColors.textSecondary,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 11),

                            // 6. Palavra-passe
                            TextFormField(
                              controller: _passwordController,
                              obscureText: _obscurePassword,
                              decoration: InputDecoration(
                                hintText: '${strings.passwordLabel} *',
                                prefixIcon: const Icon(
                                  Icons.lock_outline_rounded,
                                  color: AppColors.primary,
                                ),
                                suffixIcon: IconButton(
                                  onPressed: () => setState(
                                    () => _obscurePassword = !_obscurePassword,
                                  ),
                                  icon: Icon(
                                    _obscurePassword
                                        ? Icons.visibility_outlined
                                        : Icons.visibility_off_outlined,
                                  ),
                                ),
                              ),
                            ),
                            const SizedBox(height: 11),

                            // 7. Confirmar palavra-passe
                            TextFormField(
                              controller: _confirmPasswordController,
                              obscureText: _obscurePassword,
                              decoration: InputDecoration(
                                hintText: '${strings.confirmPasswordLabel} *',
                                prefixIcon: const Icon(
                                  Icons.lock_reset_rounded,
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                            const SizedBox(height: 11),

                            // 8. Fotografia da paragem (opcional) estilo split
                            if (_fotoBytes != null) ...[
                              Stack(
                                children: [
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(16),
                                    child: Image.memory(
                                      _fotoBytes!,
                                      width: double.infinity,
                                      height: 140,
                                      fit: BoxFit.cover,
                                    ),
                                  ),
                                  Positioned(
                                    top: 8,
                                    right: 8,
                                    child: GestureDetector(
                                      onTap: () => setState(() {
                                        _fotoBytes = null;
                                        _fotoNome = null;
                                      }),
                                      child: Container(
                                        padding: const EdgeInsets.all(6),
                                        decoration: const BoxDecoration(
                                          color: Colors.white,
                                          shape: BoxShape.circle,
                                        ),
                                        child: const Icon(
                                          Icons.close_rounded,
                                          size: 18,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ] else ...[
                              Row(
                                children: [
                                  Expanded(
                                    flex: 7,
                                    child: Container(
                                      height: 50,
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 12,
                                      ),
                                      decoration: BoxDecoration(
                                        color: AppColors.inputFill,
                                        borderRadius: BorderRadius.circular(14),
                                        border:
                                            Border.all(color: AppColors.border),
                                      ),
                                      child: Row(
                                        children: [
                                          const Icon(
                                            Icons.photo_camera_outlined,
                                            color: AppColors.primary,
                                            size: 20,
                                          ),
                                          const SizedBox(width: 8),
                                          Expanded(
                                            child: Text(
                                              strings.photoOptionalLabel,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 12.5,
                                                color: AppColors.textSecondary,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Expanded(
                                    flex: 5,
                                    child: OutlinedButton.icon(
                                      style: OutlinedButton.styleFrom(
                                        minimumSize: const Size(0, 50),
                                        backgroundColor: AppColors.surfaceTint
                                            .withValues(alpha: 0.65),
                                        foregroundColor: AppColors.primaryDark,
                                        side: const BorderSide(
                                          color: AppColors.primary,
                                        ),
                                        shape: RoundedRectangleBorder(
                                          borderRadius:
                                              BorderRadius.circular(14),
                                        ),
                                      ),
                                      onPressed: _pickPhoto,
                                      icon: const Icon(
                                        Icons.image_outlined,
                                        size: 18,
                                      ),
                                      label: Text(
                                        strings.choosePhotoBtn,
                                        overflow: TextOverflow.ellipsis,
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w700,
                                        ),
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                            const SizedBox(height: 16),

                            // Botão Submeter Pedido em cápsula verde
                            Container(
                              height: 54,
                              decoration: BoxDecoration(
                                gradient: const LinearGradient(
                                  colors: [
                                    AppColors.primaryDark,
                                    AppColors.primary,
                                    AppColors.primaryLight,
                                  ],
                                ),
                                borderRadius: BorderRadius.circular(999),
                                boxShadow: [
                                  BoxShadow(
                                    color: AppColors.primaryDark
                                        .withValues(alpha: 0.28),
                                    blurRadius: 12,
                                    offset: const Offset(0, 5),
                                  ),
                                ],
                              ),
                              child: ElevatedButton(
                                style: ElevatedButton.styleFrom(
                                  backgroundColor: Colors.transparent,
                                  shadowColor: Colors.transparent,
                                  shape: RoundedRectangleBorder(
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 14,
                                  ),
                                ),
                                onPressed: _submitting ? null : _submit,
                                child: Row(
                                  mainAxisAlignment:
                                      MainAxisAlignment.spaceBetween,
                                  children: [
                                    Container(
                                      width: 28,
                                      height: 28,
                                      decoration: const BoxDecoration(
                                        color: Colors.white,
                                        shape: BoxShape.circle,
                                      ),
                                      child: const Icon(
                                        Icons.check_rounded,
                                        size: 18,
                                        color: AppColors.primary,
                                      ),
                                    ),
                                    Text(
                                      _submitting
                                          ? '...'
                                          : strings.submitOrderBtn,
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 16,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    const Icon(
                                      Icons.chevron_right_rounded,
                                      color: Colors.white,
                                      size: 22,
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(height: 10),

                            // Checkbox Termos e Condições
                            Row(
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                SizedBox(
                                  width: 24,
                                  height: 24,
                                  child: Checkbox(
                                    value: _acceptedTerms,
                                    activeColor: AppColors.primary,
                                    onChanged: (val) => setState(
                                      () => _acceptedTerms = val ?? false,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 6),
                                Flexible(
                                  child: Wrap(
                                    alignment: WrapAlignment.center,
                                    crossAxisAlignment:
                                        WrapCrossAlignment.center,
                                    children: [
                                      Text(
                                        '${strings.acceptTermsPrefix} ',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: AppColors.textPrimary,
                                        ),
                                      ),
                                      GestureDetector(
                                        onTap: () => _openTermsDialog(strings),
                                        child: Text(
                                          strings.acceptTermsLink,
                                          style: const TextStyle(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w800,
                                            color: AppColors.primary,
                                            decoration:
                                                TextDecoration.underline,
                                          ),
                                        ),
                                      ),
                                      if (strings.acceptTermsSuffix.isNotEmpty)
                                        Text(
                                          ' ${strings.acceptTermsSuffix}',
                                          style: const TextStyle(
                                            fontSize: 12,
                                            color: AppColors.textPrimary,
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),

                      if (widget.onGoLogin != null) ...[
                        const SizedBox(height: 14),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            Text(
                              '${strings.alreadyHaveAccount} ',
                              style: const TextStyle(
                                fontSize: 13,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            GestureDetector(
                              onTap: widget.onGoLogin,
                              child: Text(
                                strings.enterHere,
                                style: const TextStyle(
                                  fontSize: 13,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
          const GuineGoFlagRibbonBottom(),
        ],
      ),
    );
  }
}
