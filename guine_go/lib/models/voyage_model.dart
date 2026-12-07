import '../core/constants/app_cities.dart';

class VoyageModel {
  const VoyageModel({
    required this.id,
    required this.paragemId,
    required this.vehicleId,
    this.vehicleMatricula,
    required this.cidadeDestino,
    required this.dataPartida,
    required this.horaPartida,
    required this.capacidadeTotal,
    required this.lugaresDisponiveis,
    this.observacoes,
    required this.estado,
  });

  final String id;
  final String paragemId;
  final String vehicleId;
  final String? vehicleMatricula;
  final String cidadeDestino;
  final String dataPartida;
  final String horaPartida;
  final int capacidadeTotal;
  final int lugaresDisponiveis;
  final String? observacoes;
  final VoyageState estado;

  factory VoyageModel.fromJson(Map<String, dynamic> json) {
    return VoyageModel(
      id: json['id']?.toString() ?? '',
      paragemId: json['paragem_id']?.toString() ?? '',
      vehicleId: json['vehicle_id']?.toString() ?? '',
      vehicleMatricula: json['vehicle_matricula']?.toString(),
      cidadeDestino: json['cidade_destino']?.toString() ?? 'Gabú',
      dataPartida: json['data_partida']?.toString() ?? '',
      horaPartida: json['hora_partida']?.toString() ?? '',
      capacidadeTotal: (json['capacidade_total'] as num?)?.toInt() ?? 1,
      lugaresDisponiveis: (json['lugares_disponiveis'] as num?)?.toInt() ?? 0,
      observacoes: json['observacoes']?.toString(),
      estado: VoyageState.fromLabel(json['estado']?.toString()),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'paragem_id': paragemId,
      'vehicle_id': vehicleId,
      'cidade_destino': cidadeDestino,
      'data_partida': dataPartida,
      'hora_partida': horaPartida,
      'capacidade_total': capacidadeTotal,
      'lugares_disponiveis': lugaresDisponiveis,
      'observacoes': observacoes,
      'estado': estado.label,
    };
  }

  VoyageModel copyWith({
    String? vehicleId,
    String? vehicleMatricula,
    String? cidadeDestino,
    String? dataPartida,
    String? horaPartida,
    int? capacidadeTotal,
    int? lugaresDisponiveis,
    String? observacoes,
    VoyageState? estado,
  }) {
    return VoyageModel(
      id: id,
      paragemId: paragemId,
      vehicleId: vehicleId ?? this.vehicleId,
      vehicleMatricula: vehicleMatricula ?? this.vehicleMatricula,
      cidadeDestino: cidadeDestino ?? this.cidadeDestino,
      dataPartida: dataPartida ?? this.dataPartida,
      horaPartida: horaPartida ?? this.horaPartida,
      capacidadeTotal: capacidadeTotal ?? this.capacidadeTotal,
      lugaresDisponiveis: lugaresDisponiveis ?? this.lugaresDisponiveis,
      observacoes: observacoes ?? this.observacoes,
      estado: estado ?? this.estado,
    );
  }
}
