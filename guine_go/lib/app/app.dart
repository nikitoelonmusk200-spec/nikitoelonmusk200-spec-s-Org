import 'package:flutter/material.dart';
import '../core/constants/app_cities.dart';
import '../core/i18n/app_localizations.dart';
import '../data/repositories/guine_go_repository.dart';
import '../features/administration/presentation/admin_dashboard_page.dart';
import '../features/authentication/presentation/landing_page.dart';
import '../features/authentication/presentation/login_page.dart';
import '../features/authentication/presentation/pending_registration_page.dart';
import '../features/registration/presentation/register_paragem_page.dart';
import '../features/stop_dashboard/presentation/paragem_dashboard_page.dart';
import '../models/paragem_model.dart';
import '../models/user_model.dart';
import '../models/vehicle_model.dart';
import '../models/voyage_model.dart';
import 'theme.dart';

enum _AppRoute {
  landing,
  login,
  register,
  pending,
  paragemDashboard,
  adminDashboard,
}

class GuineGoApp extends StatefulWidget {
  const GuineGoApp({super.key, GuineGoRepository? repository})
      : _repository = repository;

  final GuineGoRepository? _repository;

  @override
  State<GuineGoApp> createState() => _GuineGoAppState();
}

class _GuineGoAppState extends State<GuineGoApp> {
  late final GuineGoRepository _repo;
  _AppRoute _route = _AppRoute.landing;
  AppLanguage _language = AppLanguage.pt;

  UserProfileModel? _profile;
  ParagemModel? _paragem;
  ParagemModel? _pendingParagem;
  List<VehicleModel> _vehicles = [];
  List<VoyageModel> _voyages = [];
  List<ParagemModel> _allParagens = [];
  List<ParagemModel> _trashedParagens = [];
  List<UserProfileModel> _allUsers = [];
  List<Map<String, dynamic>> _activityLogs = [];

  @override
  void initState() {
    super.initState();
    _repo = widget._repository ?? GuineGoRepository();
  }

  Future<void> _onAuthenticatedParagem(AuthResult result) async {
    final paragem = result.paragem;
    if (paragem == null) return;
    final vehicles = await _repo.fetchVehicles(paragem.id);
    final voyages = await _repo.fetchVoyages(paragem.id);
    setState(() {
      _profile = result.profile;
      _paragem = paragem;
      _vehicles = vehicles;
      _voyages = voyages;
      _route = _AppRoute.paragemDashboard;
    });
  }

  Future<void> _refreshAdminData() async {
    final results = await Future.wait([
      _repo.fetchAllParagens(),
      _repo.fetchTrashedParagens(),
      _repo.fetchAllVehicles(),
      _repo.fetchAllVoyages(),
      _repo.fetchAllProfiles(),
      _repo.fetchActivityLogs(),
    ]);
    setState(() {
      _allParagens = results[0] as List<ParagemModel>;
      _trashedParagens = results[1] as List<ParagemModel>;
      _vehicles = results[2] as List<VehicleModel>;
      _voyages = results[3] as List<VoyageModel>;
      _allUsers = results[4] as List<UserProfileModel>;
      _activityLogs = results[5] as List<Map<String, dynamic>>;
    });
  }

  Future<void> _onAuthenticatedAdmin(AuthResult result) async {
    setState(() => _profile = result.profile);
    await _refreshAdminData();
    setState(() => _route = _AppRoute.adminDashboard);
  }

  Future<void> _signOut() async {
    await _repo.signOut();
    setState(() {
      _profile = null;
      _paragem = null;
      _vehicles = [];
      _voyages = [];
      _allParagens = [];
      _trashedParagens = [];
      _allUsers = [];
      _activityLogs = [];
      _route = _AppRoute.landing;
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Guiné-Go',
      debugShowCheckedModeBanner: false,
      theme: GuineGoTheme.light(),
      builder: (context, child) => Directionality(
        textDirection: _language.direction,
        child: child ?? const SizedBox.shrink(),
      ),
      home: switch (_route) {
        _AppRoute.landing => LandingPage(
            language: _language,
            onLanguageChanged: (lang) => setState(() => _language = lang),
            onEntrar: () => setState(() => _route = _AppRoute.login),
            onRegistarParagem: () => setState(() => _route = _AppRoute.register),
          ),
        _AppRoute.login => LoginPage(
            repository: _repo,
            onBack: () => setState(() => _route = _AppRoute.landing),
            onGoRegister: () => setState(() => _route = _AppRoute.register),
            onAuthenticatedParagem: _onAuthenticatedParagem,
            onAuthenticatedAdmin: _onAuthenticatedAdmin,
            onPendingParagem: (paragem) => setState(() {
              _pendingParagem = paragem;
              _route = _AppRoute.pending;
            }),
          ),
        _AppRoute.register => RegisterParagemPage(
            repository: _repo,
            language: _language,
            onLanguageChanged: (lang) => setState(() => _language = lang),
            onBack: () => setState(() => _route = _AppRoute.landing),
            onGoLogin: () => setState(() => _route = _AppRoute.login),
            onSubmittedPending: (paragem) => setState(() {
              _pendingParagem = paragem;
              _route = _AppRoute.pending;
            }),
          ),
        _AppRoute.pending => PendingRegistrationPage(
            paragem: _pendingParagem!,
            onBackToHome: () => setState(() => _route = _AppRoute.landing),
            onGoLogin: () => setState(() => _route = _AppRoute.login),
          ),
        _AppRoute.paragemDashboard => ParagemDashboardPage(
            profile: _profile!,
            paragem: _paragem!,
            vehicles: _vehicles,
            voyages: _voyages,
            onSaveVehicle: (vehicle, isNew) async {
              final saved = await _repo.saveVehicle(vehicle, isNew: isNew);
              setState(() {
                if (isNew) {
                  _vehicles = [saved, ..._vehicles];
                } else {
                  _vehicles =
                      _vehicles.map((v) => v.id == saved.id ? saved : v).toList();
                }
              });
            },
            onDeactivateVehicle: (vehicle) async {
              final updated = await _repo.saveVehicle(
                vehicle.copyWith(estado: VehicleState.inativo),
                isNew: false,
              );
              setState(() {
                _vehicles =
                    _vehicles.map((v) => v.id == updated.id ? updated : v).toList();
              });
            },
            onSaveVoyage: (voyage, isNew) async {
              final saved = await _repo.saveVoyage(voyage, isNew: isNew);
              setState(() {
                if (isNew) {
                  _voyages = [saved, ..._voyages];
                } else {
                  _voyages =
                      _voyages.map((v) => v.id == saved.id ? saved : v).toList();
                }
              });
            },
            onCancelVoyage: (voyage) async {
              final updated = await _repo.saveVoyage(
                voyage.copyWith(estado: VoyageState.cancelada),
                isNew: false,
              );
              setState(() {
                _voyages =
                    _voyages.map((v) => v.id == updated.id ? updated : v).toList();
              });
            },
            onUpdateParagem: (updated) async {
              setState(() => _paragem = updated);
            },
            onSignOut: _signOut,
          ),
        _AppRoute.adminDashboard => AdminDashboardPage(
            paragens: _allParagens,
            trashedParagens: _trashedParagens,
            vehicles: _vehicles,
            voyages: _voyages,
            users: _allUsers,
            activityLogs: _activityLogs,
            activeVoyagesCount: _voyages
                .where((v) =>
                    v.estado == VoyageState.ativa ||
                    v.estado == VoyageState.emAndamento)
                .length,
            adminName: _profile?.fullName ?? 'Administrador',
            adminEmail: _profile?.email ?? 'admin@guine-go.gw',
            onChangeStatus: (paragem, status, motivo) async {
              await _repo.updateParagemStatus(
                paragemId: paragem.id,
                newStatus: status,
                motivo: motivo,
              );
              await _refreshAdminData();
            },
            onLogValidation: (paragem, resultado, obs) async {
              await _repo.logPhoneValidation(
                paragemId: paragem.id,
                numeroContactado: paragem.telefone,
                resultado: resultado,
                confirmadoPor: _profile?.fullName ?? 'Administrador Master',
                observacoes: obs,
              );
              await _refreshAdminData();
            },
            onRestoreParagem: (paragem) async {
              await _repo.restoreParagemFromTrash(paragem.id);
              await _refreshAdminData();
            },
            onPermanentDeleteParagem: (paragem) async {
              await _repo.permanentlyDeleteParagem(paragem.id);
              await _refreshAdminData();
            },
            onDeleteActivityLog: (logId) async {
              await _repo.deleteActivityLog(logId);
              await _refreshAdminData();
            },
            onClearActivityLogs: () async {
              await _repo.clearActivityLogs();
              await _refreshAdminData();
            },
            onSignOut: _signOut,
          ),
      },
    );
  }
}
