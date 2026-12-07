import 'package:supabase_flutter/supabase_flutter.dart';

/// Configuração segura do Supabase para Flutter.
/// As credenciais devem ser fornecidas em tempo de compilação via `--dart-define`:
/// flutter run --dart-define=SUPABASE_URL=https://seu-projeto.supabase.co \
///             --dart-define=SUPABASE_ANON_KEY=sua_chave_anon_publica
abstract final class SupabaseConfig {
  static const String url = String.fromEnvironment('SUPABASE_URL');
  static const String anonKey = String.fromEnvironment('SUPABASE_ANON_KEY');

  static bool get isConfigured => url.isNotEmpty && anonKey.isNotEmpty;

  static Future<void> initializeIfConfigured() async {
    if (!isConfigured) return;
    await Supabase.initialize(
      url: url,
      anonKey: anonKey,
    );
  }

  static SupabaseClient? get clientOrNull =>
      isConfigured ? Supabase.instance.client : null;
}
