import '../core/constants/app_cities.dart';

class VehicleModel {
  const VehicleModel({
    required this.id,
    required this.paragemId,
    required this.matricula,
    required this.marca,
    required this.modelo,
    required this.tipo,
    required this.capacidade,
    this.fotoUrl,
    required this.estado,
  });

  final String id;
  final String paragemId;
  final String matricula;
  final String marca;
  final String modelo;
  final VehicleType tipo;
  final int capacidade;
  final String? fotoUrl;
  final VehicleState estado;

  factory VehicleModel.fromJson(Map<String, dynamic> json) {
    return VehicleModel(
      id: json['id']?.toString() ?? '',
      paragemId: json['paragem_id']?.toString() ?? '',
      matricula: json['matricula']?.toString() ?? '',
      marca: json['marca']?.toString() ?? '',
      modelo: json['modelo']?.toString() ?? '',
      tipo: VehicleType.fromLabel(json['tipo']?.toString()),
      capacidade: (json['capacidade'] as num?)?.toInt() ?? 1,
      fotoUrl: json['foto_url']?.toString(),
      estado: VehicleState.fromLabel(json['estado']?.toString()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'paragem_id': paragemId,
      'matricula': matricula,
      'marca': marca,
      'modelo': modelo,
      'tipo': tipo.label,
      'capacidade': capacidade,
      'foto_url': fotoUrl,
      'estado': estado.label,
    };
  }

  VehicleModel copyWith({
    String? matricula,
    String? marca,
    String? modelo,
    VehicleType? tipo,
    int? capacidade,
    String? fotoUrl,
    VehicleState? estado,
  }) {
    return VehicleModel(
      id: id,
      paragemId: paragemId,
      matricula: matricula ?? this.matricula,
      marca: marca ?? this.marca,
      modelo: modelo ?? this.modelo,
      tipo: tipo ?? this.tipo,
      capacidade: capacidade ?? this.capacidade,
      fotoUrl: fotoUrl ?? this.fotoUrl,
      estado: estado ?? this.estado,
    );
  }
}
