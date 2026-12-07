/// Cidades iniciais oficiais da Guiné-Bissau na v1.0.
abstract final class AppCities {
  static const List<String> iniciais = ['Bissau', 'Gabú', 'Bafatá'];
}

enum ParagemStatus {
  pending('PENDING', 'Pendente'),
  approved('APPROVED', 'Aprovada'),
  rejected('REJECTED', 'Rejeitada'),
  suspended('SUSPENDED', 'Suspensa'),
  blocked('BLOCKED', 'Bloqueada');

  const ParagemStatus(this.code, this.label);
  final String code;
  final String label;

  static ParagemStatus fromCode(String? value) {
    return ParagemStatus.values.firstWhere(
      (e) => e.code == value,
      orElse: () => ParagemStatus.pending,
    );
  }
}

enum VehicleType {
  autocarro('Autocarro'),
  miniautocarro('Miniautocarro'),
  hiace('Hiace'),
  carrinha('Carrinha'),
  outro('Outro');

  const VehicleType(this.label);
  final String label;

  static VehicleType fromLabel(String? value) {
    if (value == 'Mini-autocarro') return VehicleType.miniautocarro;
    return VehicleType.values.firstWhere(
      (e) => e.label == value,
      orElse: () => VehicleType.autocarro,
    );
  }
}

enum VehicleState {
  ativo('Ativo'),
  inativo('Inativo'),
  manutencao('Em manutenção');

  const VehicleState(this.label);
  final String label;

  static VehicleState fromLabel(String? value) {
    return VehicleState.values.firstWhere(
      (e) => e.label == value,
      orElse: () => VehicleState.ativo,
    );
  }
}

enum VoyageState {
  programada('Programada'),
  ativa('Ativa'),
  emAndamento('Em andamento'),
  concluida('Concluída'),
  cancelada('Cancelada');

  const VoyageState(this.label);
  final String label;

  static VoyageState fromLabel(String? value) {
    return VoyageState.values.firstWhere(
      (e) => e.label == value,
      orElse: () => VoyageState.programada,
    );
  }
}
