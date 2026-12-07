import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/i18n/app_localizations.dart';
import '../../../core/widgets/guine_go_brand.dart';

class LandingPage extends StatelessWidget {
  const LandingPage({
    super.key,
    required this.language,
    required this.onLanguageChanged,
    required this.onEntrar,
    required this.onRegistarParagem,
  });

  final AppLanguage language;
  final ValueChanged<AppLanguage> onLanguageChanged;
  final VoidCallback onEntrar;
  final VoidCallback onRegistarParagem;

  void _showAboutDialog(BuildContext context, AppStrings t) {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
        title: Text(
          t.aboutBtn,
          style: const TextStyle(
            color: AppColors.primaryDark,
            fontWeight: FontWeight.w700,
          ),
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t.aboutDesc, style: const TextStyle(fontSize: 14, height: 1.45)),
            const SizedBox(height: 12),
            Text(
              t.pendingNotice,
              style: const TextStyle(
                fontSize: 13,
                color: AppColors.textSecondary,
                height: 1.45,
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(t.closeBtn),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final t = AppStrings.of(language);

    return Scaffold(
      backgroundColor: Colors.white,
      body: Column(
        children: [
          Expanded(
            child: SingleChildScrollView(
              child: Column(
                children: [
                  // Secção Superior Panorâmica com céu, monumento de Bissau e seletor de idioma no canto
                  Stack(
                    children: [
                      Container(
                        width: double.infinity,
                        decoration: const BoxDecoration(
                          gradient: LinearGradient(
                            begin: Alignment.topCenter,
                            end: Alignment.bottomCenter,
                            colors: [
                              Color(0xFF94C9FA),
                              Color(0xFFCBE6FD),
                              Color(0xFFEAF5FD),
                            ],
                          ),
                        ),
                        child: Stack(
                          children: [
                            Positioned.fill(
                              top: 110,
                              child: Opacity(
                                opacity: 0.92,
                                child: Image.asset(
                                  'assets/images/hero_bissau.jpg',
                                  fit: BoxFit.cover,
                                ),
                              ),
                            ),
                            Column(
                              children: [
                                SafeArea(
                                  bottom: false,
                                  child: Padding(
                                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
                                    child: Row(
                                      mainAxisAlignment: MainAxisAlignment.end,
                                      children: [
                                        GuineaBissauFlagLanguageSelector(
                                          language: language,
                                          onChanged: onLanguageChanged,
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                                const GuineGoBusEmblem(width: 148),
                                const SizedBox(height: 6),
                                RichText(
                                  text: const TextSpan(
                                    style: TextStyle(
                                      fontSize: 42,
                                      fontWeight: FontWeight.w900,
                                      fontStyle: FontStyle.italic,
                                      letterSpacing: -0.6,
                                    ),
                                    children: [
                                      TextSpan(
                                        text: 'Guiné-',
                                        style: TextStyle(color: AppColors.primaryDark),
                                      ),
                                      TextSpan(
                                        text: 'Go',
                                        style: TextStyle(color: Color(0xFF0F1F18)),
                                      ),
                                    ],
                                  ),
                                ),
                                Text(
                                  t.tagline,
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w700,
                                    fontStyle: FontStyle.italic,
                                    color: Color(0xFF0F1F18),
                                  ),
                                ),
                                const SizedBox(height: 110),
                                ClipPath(
                                  clipper: _BottomWaveClipper(),
                                  child: Container(
                                    height: 46,
                                    color: Colors.white,
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),

                  // Secção Branca Inferior com botões pílula idênticos à imagem
                  Padding(
                    padding: const EdgeInsets.fromLTRB(24, 6, 24, 24),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 420),
                      child: Column(
                        children: [
                          Text(
                            t.heroTitle,
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                              fontSize: 23,
                              fontWeight: FontWeight.w800,
                              fontStyle: FontStyle.italic,
                              color: Color(0xFF0F1F18),
                              height: 1.25,
                            ),
                          ),
                          const SizedBox(height: 24),
                          ElevatedButton(
                            onPressed: onEntrar,
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Icon(Icons.login_rounded, size: 20),
                                Text(t.enterBtn),
                                const Icon(Icons.chevron_right_rounded, size: 22),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                          OutlinedButton(
                            onPressed: onRegistarParagem,
                            child: Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                const Icon(Icons.storefront_outlined, size: 20),
                                Text(t.registerStopBtn),
                                const Icon(Icons.chevron_right_rounded, size: 22),
                              ],
                            ),
                          ),
                          const SizedBox(height: 12),
                          TextButton.icon(
                            onPressed: () => _showAboutDialog(context, t),
                            icon: const Icon(
                              Icons.info_outline_rounded,
                              size: 18,
                              color: AppColors.textSecondary,
                            ),
                            label: Text(
                              t.aboutBtn,
                              style: const TextStyle(color: AppColors.textPrimary),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const GuineGoFlagRibbonBottom(),
        ],
      ),
    );
  }
}

class _BottomWaveClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    return Path()
      ..moveTo(0, size.height * 0.72)
      ..quadraticBezierTo(size.width * 0.28, 0, size.width * 0.58, size.height * 0.52)
      ..quadraticBezierTo(size.width * 0.82, size.height * 0.88, size.width, 0)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
  }

  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}
