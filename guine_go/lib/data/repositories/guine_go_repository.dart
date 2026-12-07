import 'dart:typed_data';
import 'package:supabase_flutter/supabase_flutter.dart';
import '../../core/constants/app_cities.dart';
import '../../core/services/supabase_config.dart';
import '../../models/paragem_model.dart';
import '../../models/user_model.dart';
import '../../models/vehicle_model.dart';
import '../../models/voyage_model.dart';

class AuthResult {
  const AuthResult({
    required this.profile,
    this.paragem,
  });

  final UserProfileModel profile;
  final ParagemModel? paragem;
}

class PendingAccountException implements Exception {
  const PendingAccountException(this.paragem);
  final ParagemModel paragem;
}

class GuineGoRepository {
  GuineGoRepository({SupabaseClient? client})
      : _client = client ?? SupabaseConfig.clientOrNull;

  final SupabaseClient? _client;

  SupabaseClient get _supabase {
    final c = _client;
    if (c == null) {
      throw StateError(
        'Supabase não configurado. Execute com --dart-define=SUPABASE_URL=... '
        'e --dart-define=SUPABASE_ANON_KEY=...',
      );
    }
    return c;
  }

  /// Registo de uma nova paragem — cria conta no Supabase Auth + perfil + registo PENDING.
  Future<ParagemModel> registerParagem({
    required String nome,
    required String cidadeOrigem,
    required String cidadeDestino,
    required String responsavelNome,
    required String telefone,
    required String password,
    Uint8List? fotoBytes,
    String? fotoExtensao,
  }) async {
    final cleanPhone = telefone.replaceAll(RegExp(r'[\s\-().]'), '').trim();
    final syntheticEmail =
        '${cleanPhone.replaceAll('+', '')}@paragem.guinego.gw';

    final authRes = await _supabase.auth.signUp(
      email: syntheticEmail,
      password: password,
      data: {
        'full_name': responsavelNome,
        'phone': cleanPhone,
        'role': UserRole.gestorParagem.code,
      },
    );

    final userId = authRes.user?.id;
    if (userId == null) {
      throw Exception('Não foi possível criar a conta no Supabase Auth.');
    }

    String? fotoUrl;
    if (fotoBytes != null && fotoBytes.isNotEmpty) {
      final ext = fotoExtensao ?? 'jpg';
      final path = 'paragens/$userId-${DateTime.now().millisecondsSinceEpoch}.$ext';
      await _supabase.storage.from('paragens-media').uploadBinary(path, fotoBytes);
      fotoUrl = _supabase.storage.from('paragens-media').getPublicUrl(path);
    }

    await _supabase.from('profiles').insert({
      'id': userId,
      'role': UserRole.gestorParagem.code,
      'full_name': responsavelNome.trim(),
      'phone': cleanPhone,
      'email': syntheticEmail,
      'status': 'ACTIVE',
    });

    final inserted = await _supabase
        .from('paragens')
        .insert({
          'user_id': userId,
          'nome': nome.trim(),
          'cidade_origem': cidadeOrigem,
          'cidade_destino': cidadeDestino,
          'responsavel_nome': responsavelNome.trim(),
          'telefone': cleanPhone,
          'foto_url': fotoUrl,
          'status': ParagemStatus.pending.code,
        })
        .select()
        .single();

    // Termina sessão imediata para impedir acesso antes da aprovação Master
    await _supabase.auth.signOut();

    return ParagemModel.fromJson(inserted);
  }

  /// Login do Gestor da Paragem por telefone ou email.
  Future<AuthResult> signInParagem({
    required String identifier,
    required String password,
  }) async {
    final clean = identifier.trim();
    final email = clean.contains('@')
        ? clean
        : '${clean.replaceAll(RegExp(r'[\s\-().+]'), '')}@paragem.guinego.gw';

    final res = await _supabase.auth.signInWithPassword(
      email: email,
      password: password,
    );
    final user = res.user;
    if (user == null) {
      throw Exception('Credenciais inválidas.');
    }

    final profileMap = await _supabase
        .from('profiles')
        .select()
        .eq('id', user.id)
        .single();
    final profile = UserProfileModel.fromJson(profileMap);

    final paragemMap = await _supabase
        .from('paragens')
        .select()
        .eq('user_id', user.id)
        .single();
    final paragem = ParagemModel.fromJson(paragemMap);

    if (paragem.status == ParagemStatus.pending) {
      await _supabase.auth.signOut();
      throw PendingAccountException(paragem);
    }
    if (paragem.status != ParagemStatus.approved) {
      await _supabase.auth.signOut();
      throw Exception(
        'Paragem ${paragem.status.label}. Contacte o Administrador Master.',
      );
    }

    return AuthResult(profile: profile, paragem: paragem);
  }

  /// Login exclusivo do Administrador Master.
  Future<AuthResult> signInAdmin({
    required String email,
    required String password,
  }) async {
    final res = await _supabase.auth.signInWithPassword(
      email: email.trim(),
      password: password,
    );
    final user = res.user;
    if (user == null) {
      throw Exception('Credenciais inválidas.');
    }

    final profileMap = await _supabase
        .from('profiles')
        .select()
        .eq('id', user.id)
        .single();
    final profile = UserProfileModel.fromJson(profileMap);

    if (profile.role != UserRole.adminMaster) {
      await _supabase.auth.signOut();
      throw Exception('Acesso reservado ao Administrador Master.');
    }

    return AuthResult(profile: profile);
  }

  Future<void> signOut() async {
    if (_client != null) {
      await _client.auth.signOut();
    }
  }

  // ---- Operações da Paragem ----

  Future<List<VehicleModel>> fetchVehicles(String paragemId) async {
    final rows = await _supabase
        .from('vehicules')
        .select()
        .eq('paragem_id', paragemId)
        .order('created_at', ascending: false);
    return rows.map((e) => VehicleModel.fromJson(e)).toList();
  }

  Future<VehicleModel> saveVehicle(VehicleModel vehicle, {bool isNew = true}) async {
    if (isNew) {
      final inserted = await _supabase
          .from('vehicules')
          .insert({
            'paragem_id': vehicle.paragemId,
            'matricula': vehicle.matricula.toUpperCase().trim(),
            'marca': vehicle.marca.trim(),
            'modelo': vehicle.modelo.trim(),
            'tipo': vehicle.tipo.label,
            'capacidade': vehicle.capacidade,
            'foto_url': vehicle.fotoUrl,
            'estado': vehicle.estado.label,
          })
          .select()
          .single();
      return VehicleModel.fromJson(inserted);
    }
    final updated = await _supabase
        .from('vehicules')
        .update({
          'matricula': vehicle.matricula.toUpperCase().trim(),
          'marca': vehicle.marca.trim(),
          'modelo': vehicle.modelo.trim(),
          'tipo': vehicle.tipo.label,
          'capacidade': vehicle.capacidade,
          'estado': vehicle.estado.label,
        })
        .eq('id', vehicle.id)
        .select()
        .single();
    return VehicleModel.fromJson(updated);
  }

  Future<List<VoyageModel>> fetchVoyages(String paragemId) async {
    final rows = await _supabase
        .from('voyages')
        .select()
        .eq('paragem_id', paragemId)
        .order('data_partida', ascending: true);
    return rows.map((e) => VoyageModel.fromJson(e)).toList();
  }

  Future<VoyageModel> saveVoyage(VoyageModel voyage, {bool isNew = true}) async {
    if (isNew) {
      final inserted = await _supabase
          .from('voyages')
          .insert({
            'paragem_id': voyage.paragemId,
            'vehicle_id': voyage.vehicleId,
            'cidade_destino': voyage.cidadeDestino,
            'data_partida': voyage.dataPartida,
            'hora_partida': voyage.horaPartida,
            'capacidade_total': voyage.capacidadeTotal,
            'lugares_disponiveis': voyage.lugaresDisponiveis,
            'observacoes': voyage.observacoes,
            'estado': voyage.estado.label,
          })
          .select()
          .single();
      return VoyageModel.fromJson(inserted);
    }
    final updated = await _supabase
        .from('voyages')
        .update({
          'vehicle_id': voyage.vehicleId,
          'cidade_destino': voyage.cidadeDestino,
          'data_partida': voyage.dataPartida,
          'hora_partida': voyage.horaPartida,
          'capacidade_total': voyage.capacidadeTotal,
          'lugares_disponiveis': voyage.lugaresDisponiveis,
          'observacoes': voyage.observacoes,
          'estado': voyage.estado.label,
        })
        .eq('id', voyage.id)
        .select()
        .single();
    return VoyageModel.fromJson(updated);
  }

  // ---- Operações do Administrador Master ----

  Future<List<ParagemModel>> fetchAllParagens({
    String? statusCode,
    bool includeTrashed = false,
  }) async {
    var query = _supabase.from('paragens').select();
    if (!includeTrashed) {
      query = query.isFilter('trashed_at', null);
    }
    if (statusCode != null) {
      query = query.eq('status', statusCode);
    }
    final rows = await query.order('created_at', ascending: false);
    return rows.map((e) => ParagemModel.fromJson(e)).toList();
  }

  Future<List<ParagemModel>> fetchTrashedParagens() async {
    final rows = await _supabase
        .from('paragens')
        .select()
        .not('trashed_at', 'is', null)
        .order('trashed_at', ascending: false);
    return rows.map((e) => ParagemModel.fromJson(e)).toList();
  }

  Future<void> updateParagemStatus({
    required String paragemId,
    required ParagemStatus newStatus,
    String? motivo,
  }) async {
    final trashedAt =
        newStatus == ParagemStatus.rejected ? DateTime.now().toIso8601String() : null;
    await _supabase.from('paragens').update({
      'status': newStatus.code,
      'status_motivo': motivo,
      'trashed_at': trashedAt,
    }).eq('id', paragemId);
  }

  Future<void> restoreParagemFromTrash(String paragemId) async {
    await _supabase.from('paragens').update({
      'status': ParagemStatus.pending.code,
      'status_motivo': 'Restaurada pelo Administrador Master',
      'trashed_at': null,
    }).eq('id', paragemId);
  }

  Future<void> permanentlyDeleteParagem(String paragemId) async {
    await _supabase.from('voyages').delete().eq('paragem_id', paragemId);
    await _supabase.from('vehicules').delete().eq('paragem_id', paragemId);
    await _supabase.from('validations').delete().eq('paragem_id', paragemId);
    await _supabase.from('paragens').delete().eq('id', paragemId);
  }

  Future<List<Map<String, dynamic>>> fetchActivityLogs({int limit = 100}) async {
    final rows = await _supabase
        .from('activity_logs')
        .select()
        .order('created_at', ascending: false)
        .limit(limit);
    return List<Map<String, dynamic>>.from(rows);
  }

  Future<void> deleteActivityLog(String logId) async {
    await _supabase.from('activity_logs').delete().eq('id', logId);
  }

  Future<void> clearActivityLogs() async {
    await _supabase.from('activity_logs').delete().neq('id', '');
  }

  Future<List<VehicleModel>> fetchAllVehicles() async {
    final rows = await _supabase
        .from('vehicules')
        .select()
        .order('created_at', ascending: false);
    return rows.map((e) => VehicleModel.fromJson(e)).toList();
  }

  Future<List<VoyageModel>> fetchAllVoyages() async {
    final rows = await _supabase
        .from('voyages')
        .select()
        .order('data_partida', ascending: false);
    return rows.map((e) => VoyageModel.fromJson(e)).toList();
  }

  Future<List<UserProfileModel>> fetchAllProfiles() async {
    final rows = await _supabase
        .from('profiles')
        .select()
        .order('created_at', ascending: false);
    return rows.map((e) => UserProfileModel.fromJson(e)).toList();
  }

  Future<void> logPhoneValidation({
    required String paragemId,
    required String numeroContactado,
    required String resultado,
    required String confirmadoPor,
    String? observacoes,
  }) async {
    await _supabase.from('validations').insert({
      'paragem_id': paragemId,
      'numero_contactado': numeroContactado,
      'resultado': resultado,
      'confirmado_por': confirmadoPor,
      'observacoes': observacoes,
    });
  }
}
