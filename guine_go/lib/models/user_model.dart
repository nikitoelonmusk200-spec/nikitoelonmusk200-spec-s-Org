enum UserRole {
  adminMaster('ADMIN_MASTER', 'Administrador Master'),
  gestorParagem('GESTOR_PARAGEM', 'Gestor da Paragem');

  const UserRole(this.code, this.label);
  final String code;
  final String label;

  static UserRole fromCode(String? value) {
    if (value == 'ADMIN_MASTER') return UserRole.adminMaster;
    return UserRole.gestorParagem;
  }
}

class UserProfileModel {
  const UserProfileModel({
    required this.id,
    required this.role,
    required this.fullName,
    this.phone,
    this.email,
    required this.status,
  });

  final String id;
  final UserRole role;
  final String fullName;
  final String? phone;
  final String? email;
  final String status;

  factory UserProfileModel.fromJson(Map<String, dynamic> json) {
    return UserProfileModel(
      id: json['id']?.toString() ?? '',
      role: UserRole.fromCode(json['role']?.toString()),
      fullName: json['full_name']?.toString() ?? '',
      phone: json['phone']?.toString(),
      email: json['email']?.toString(),
      status: json['status']?.toString() ?? 'ACTIVE',
    );
  }
}
