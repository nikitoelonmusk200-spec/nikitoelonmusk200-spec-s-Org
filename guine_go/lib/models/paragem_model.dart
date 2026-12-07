import '../core/constants/app_cities.dart';

class ParagemModel {
  const ParagemModel({
    required this.id,
    required this.nome,
    required this.cidadeOrigem,
    required this.cidadeDestino,
    required this.responsavelNome,
    required this.telefone,
    this.fotoUrl,
    this.horarioAbertura = '06:00',
    this.horarioFecho = '20:00',
    this.observacoes,
    required this.status,
    this.statusMotivo,
    this.trashedAt,
    this.createdAt,
  });

  final String id;
  final String nome;
  final String cidadeOrigem;
  final String cidadeDestino;
  final String responsavelNome;
  final String telefone;
  final String? fotoUrl;
  final String horarioAbertura;
  final String horarioFecho;
  final String? observacoes;
  final ParagemStatus status;
  final String? statusMotivo;
  final String? trashedAt;
  final String? createdAt;

  String get rota => '$cidadeOrigem → $cidadeDestino';
  bool get isTrashed => trashedAt != null && trashedAt!.isNotEmpty;

  factory ParagemModel.fromJson(Map<String, dynamic> json) {
    return ParagemModel(
      id: json['id']?.toString() ?? '',
      nome: json['nome']?.toString() ?? '',
      cidadeOrigem: json['cidade_origem']?.toString() ?? 'Bissau',
      cidadeDestino: json['cidade_destino']?.toString() ?? 'Gabú',
      responsavelNome: json['responsavel_nome']?.toString() ?? '',
      telefone: json['telefone']?.toString() ?? '',
      fotoUrl: json['foto_url']?.toString(),
      horarioAbertura: json['horario_abertura']?.toString() ?? '06:00',
      horarioFecho: json['horario_fecho']?.toString() ?? '20:00',
      observacoes: json['observacoes']?.toString(),
      status: ParagemStatus.fromCode(json['status']?.toString()),
      statusMotivo: json['status_motivo']?.toString(),
      trashedAt: json['trashed_at']?.toString(),
      createdAt: json['created_at']?.toString(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'nome': nome,
      'cidade_origem': cidadeOrigem,
      'cidade_destino': cidadeDestino,
      'responsavel_nome': responsavelNome,
      'telefone': telefone,
      'foto_url': fotoUrl,
      'horario_abertura': horarioAbertura,
      'horario_fecho': horarioFecho,
      'observacoes': observacoes,
      'status': status.code,
      'status_motivo': statusMotivo,
      'trashed_at': trashedAt,
    };
  }

  ParagemModel copyWith({
    String? nome,
    String? cidadeOrigem,
    String? cidadeDestino,
    String? responsavelNome,
    String? telefone,
    String? fotoUrl,
    String? horarioAbertura,
    String? horarioFecho,
    String? observacoes,
    ParagemStatus? status,
    String? statusMotivo,
    String? trashedAt,
  }) {
    return ParagemModel(
      id: id,
      nome: nome ?? this.nome,
      cidadeOrigem: cidadeOrigem ?? this.cidadeOrigem,
      cidadeDestino: cidadeDestino ?? this.cidadeDestino,
      responsavelNome: responsavelNome ?? this.responsavelNome,
      telefone: telefone ?? this.telefone,
      fotoUrl: fotoUrl ?? this.fotoUrl,
      horarioAbertura: horarioAbertura ?? this.horarioAbertura,
      horarioFecho: horarioFecho ?? this.horarioFecho,
      observacoes: observacoes ?? this.observacoes,
      status: status ?? this.status,
      statusMotivo: statusMotivo ?? this.statusMotivo,
      trashedAt: trashedAt ?? this.trashedAt,
      createdAt: createdAt,
    );
  }
}
