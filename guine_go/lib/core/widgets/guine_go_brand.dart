import 'package:flutter/material.dart';
import '../constants/app_colors.dart';
import '../i18n/app_localizations.dart';

/// Logotipo oficial fixo Guiné-Go (emblema circular).
class GuineGoBusEmblem extends StatelessWidget {
  const GuineGoBusEmblem({
    super.key,
    this.width = 140,
    this.showModelBadge = false,
  });

  final double width;
  final bool showModelBadge;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: width,
      height: width,
      decoration: BoxDecoration(
        color: Colors.white,
        shape: BoxShape.circle,
        border: Border.all(color: Colors.white, width: 3),
        boxShadow: [
          BoxShadow(
            color: AppColors.primaryDark.withValues(alpha: 0.16),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: ClipOval(
        child: Image.asset(
          'assets/images/guine_go_official_logo.png',
          fit: BoxFit.cover,
          errorBuilder: (_, _, _) => const Icon(
            Icons.directions_bus_rounded,
            color: AppColors.primaryDark,
            size: 42,
          ),
        ),
      ),
    );
  }
}

class GuineGoHorizontalLogo extends StatelessWidget {
  const GuineGoHorizontalLogo({super.key});

  @override
  Widget build(BuildContext context) {
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        const GuineGoBusEmblem(width: 60),
        const SizedBox(width: 12),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisSize: MainAxisSize.min,
          children: [
            RichText(
              text: const TextSpan(
                style: TextStyle(
                  fontSize: 23,
                  fontWeight: FontWeight.w800,
                  height: 1.05,
                ),
                children: [
                  TextSpan(
                    text: 'Guiné',
                    style: TextStyle(color: AppColors.primaryDark),
                  ),
                  TextSpan(
                    text: '-Go',
                    style: TextStyle(color: AppColors.flagRed),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 2),
            Text(
              'Viajar é mais fácil na Guiné-Bissau',
              style: TextStyle(
                fontSize: 10.5,
                color: AppColors.textSecondary,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
      ],
    );
  }
}

/// Cabeçalho curvo verde conforme ecrãs 2 e 3 da referência visual.
class CurvedGreenHeader extends StatelessWidget {
  const CurvedGreenHeader({
    super.key,
    required this.title,
    this.leading,
    this.trailing,
    this.bottomContent,
  });

  final String title;
  final Widget? leading;
  final Widget? trailing;
  final Widget? bottomContent;

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [AppColors.primaryDark, AppColors.primaryLight],
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          SafeArea(
            bottom: false,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
              child: Row(
                children: [
                  SizedBox(width: 48, child: leading ?? const SizedBox.shrink()),
                  Expanded(
                    child: Text(
                      title,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 18,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  SizedBox(width: 48, child: trailing ?? const SizedBox.shrink()),
                ],
              ),
            ),
          ),
          if (bottomContent != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 14),
              child: bottomContent,
            ),
          ClipPath(
            clipper: _WaveUpClipper(),
            child: Container(
              height: 24,
              color: AppColors.background,
            ),
          ),
        ],
      ),
    );
  }
}

class _WaveUpClipper extends CustomClipper<Path> {
  @override
  Path getClip(Size size) {
    final path = Path()
      ..moveTo(0, size.height)
      ..quadraticBezierTo(size.width * 0.5, 0, size.width, size.height)
      ..lineTo(size.width, size.height)
      ..lineTo(0, size.height)
      ..close();
    return path;
  }

  @override
  bool shouldReclip(covariant CustomClipper<Path> oldClipper) => false;
}

/// Fita inferior inspirada na bandeira da Guiné-Bissau (ecrã 1 e ecrã de registo).
class GuineGoFlagRibbonBottom extends StatelessWidget {
  const GuineGoFlagRibbonBottom({super.key});

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 22,
      width: double.infinity,
      child: CustomPaint(
        painter: _FlagRibbonPainter(),
      ),
    );
  }
}

class _FlagRibbonPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;

    final red = Path()
      ..moveTo(0, 0)
      ..quadraticBezierTo(w * 0.25, h * 0.7, w * 0.55, h * 0.85)
      ..lineTo(w * 0.55, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(red, Paint()..color = AppColors.flagRed);

    final yellow = Path()
      ..moveTo(0, h * 0.32)
      ..quadraticBezierTo(w * 0.35, h * 0.88, w * 0.75, h * 0.55)
      ..lineTo(w * 0.75, h)
      ..lineTo(0, h)
      ..close();
    canvas.drawPath(yellow, Paint()..color = AppColors.flagYellow);

    final green = Path()
      ..moveTo(w * 0.38, h)
      ..quadraticBezierTo(w * 0.72, h * 0.2, w, 0)
      ..lineTo(w, h)
      ..close();
    canvas.drawPath(green, Paint()..color = AppColors.primaryDark);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class StatusBadge extends StatelessWidget {
  const StatusBadge({
    super.key,
    required this.label,
    required this.color,
  });

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: 0.3)),
      ),
      child: Text(
        label,
        style: TextStyle(
          color: color,
          fontSize: 11,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

/// Seletor circular de idioma com a bandeira da Guiné-Bissau no canto superior direito.
class GuineaBissauFlagLanguageSelector extends StatelessWidget {
  const GuineaBissauFlagLanguageSelector({
    super.key,
    required this.language,
    required this.onChanged,
  });

  final AppLanguage language;
  final ValueChanged<AppLanguage> onChanged;

  @override
  Widget build(BuildContext context) {
    return PopupMenuButton<AppLanguage>(
      initialValue: language,
      onSelected: onChanged,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
      itemBuilder: (_) => AppLanguage.values
          .map(
            (lang) => PopupMenuItem<AppLanguage>(
              value: lang,
              child: Row(
                children: [
                  SizedBox(
                    width: 24,
                    height: 24,
                    child: CustomPaint(painter: _CircularFlagPainter(lang)),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      lang.nativeName,
                      style: TextStyle(
                        fontWeight:
                            lang == language ? FontWeight.w800 : FontWeight.w500,
                      ),
                    ),
                  ),
                  Text(
                    lang.shortCode,
                    style: const TextStyle(
                      fontSize: 11,
                      color: AppColors.textSecondary,
                    ),
                  ),
                ],
              ),
            ),
          )
          .toList(),
      child: Container(
        padding: const EdgeInsets.fromLTRB(4, 4, 8, 4),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.88),
          borderRadius: BorderRadius.circular(999),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.08),
              blurRadius: 6,
            ),
          ],
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              width: 26,
              height: 26,
              child: CustomPaint(painter: _CircularFlagPainter(language)),
            ),
            const SizedBox(width: 4),
            const Icon(
              Icons.keyboard_arrow_down_rounded,
              size: 18,
              color: AppColors.textPrimary,
            ),
          ],
        ),
      ),
    );
  }
}

class _CircularFlagPainter extends CustomPainter {
  _CircularFlagPainter(this.language);
  final AppLanguage language;

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.width / 2;
    canvas.save();
    canvas.clipPath(
      Path()..addOval(Rect.fromCircle(center: center, radius: radius)),
    );

    if (language == AppLanguage.pt) {
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width * 0.36, size.height),
        Paint()..color = AppColors.flagRed,
      );
      canvas.drawRect(
        Rect.fromLTWH(size.width * 0.36, 0, size.width * 0.64, size.height * 0.5),
        Paint()..color = AppColors.flagYellow,
      );
      canvas.drawRect(
        Rect.fromLTWH(
          size.width * 0.36,
          size.height * 0.5,
          size.width * 0.64,
          size.height * 0.5,
        ),
        Paint()..color = AppColors.flagGreen,
      );
      canvas.drawCircle(
        Offset(size.width * 0.18, size.height * 0.5),
        size.width * 0.09,
        Paint()..color = Colors.black,
      );
    } else if (language == AppLanguage.fr) {
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width / 3, size.height),
        Paint()..color = const Color(0xFF0055A4),
      );
      canvas.drawRect(
        Rect.fromLTWH(size.width / 3, 0, size.width / 3, size.height),
        Paint()..color = Colors.white,
      );
      canvas.drawRect(
        Rect.fromLTWH(size.width * 2 / 3, 0, size.width / 3, size.height),
        Paint()..color = const Color(0xFFEF4135),
      );
    } else if (language == AppLanguage.en) {
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width, size.height),
        Paint()..color = const Color(0xFF012169),
      );
      final whiteCross = Paint()..color = Colors.white;
      canvas.drawRect(
        Rect.fromLTWH(size.width * 0.4, 0, size.width * 0.2, size.height),
        whiteCross,
      );
      canvas.drawRect(
        Rect.fromLTWH(0, size.height * 0.4, size.width, size.height * 0.2),
        whiteCross,
      );
      final redCross = Paint()..color = const Color(0xFFC8102E);
      canvas.drawRect(
        Rect.fromLTWH(size.width * 0.44, 0, size.width * 0.12, size.height),
        redCross,
      );
      canvas.drawRect(
        Rect.fromLTWH(0, size.height * 0.44, size.width, size.height * 0.12),
        redCross,
      );
    } else if (language == AppLanguage.es) {
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width, size.height * 0.25),
        Paint()..color = const Color(0xFFAA151B),
      );
      canvas.drawRect(
        Rect.fromLTWH(0, size.height * 0.25, size.width, size.height * 0.5),
        Paint()..color = const Color(0xFFF1BF00),
      );
      canvas.drawRect(
        Rect.fromLTWH(0, size.height * 0.75, size.width, size.height * 0.25),
        Paint()..color = const Color(0xFFAA151B),
      );
    } else if (language == AppLanguage.zh) {
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width, size.height),
        Paint()..color = const Color(0xFFDE2910),
      );
      canvas.drawCircle(
        Offset(size.width * 0.3, size.height * 0.35),
        size.width * 0.12,
        Paint()..color = const Color(0xFFFFDE00),
      );
    } else {
      canvas.drawRect(
        Rect.fromLTWH(0, 0, size.width, size.height),
        Paint()..color = const Color(0xFF006C35),
      );
      canvas.drawRect(
        Rect.fromLTWH(size.width * 0.22, size.height * 0.45, size.width * 0.56, 3),
        Paint()..color = Colors.white,
      );
    }

    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _CircularFlagPainter oldDelegate) =>
      oldDelegate.language != language;
}
