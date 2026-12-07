import 'package:flutter/material.dart';
import '../../../core/constants/app_cities.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/widgets/guine_go_brand.dart';
import '../../../models/paragem_model.dart';
import '../../../models/user_model.dart';
import '../../../models/vehicle_model.dart';
import '../../../models/voyage_model.dart';
import '../../vehicles/presentation/vehicles_page.dart';
import '../../voyages/presentation/voyages_page.dart';

enum _ParagemMenu {
  visaoGeral,
  minhaParagem,
  veiculos,
  viagens,
  notificacoes,
  perfil,
}

class ParagemDashboardPage extends StatefulWidget {
  const ParagemDashboardPage({
    super.key,
    required this.profile,
    required this.paragem,
    required this.vehicles,
    required this.voyages,
    required this.onSaveVehicle,
    required this.onDeactivateVehicle,
    required this.onSaveVoyage,
    required this.onCancelVoyage,
    required this.onUpdateParagem,
    required this.onSignOut,
  });

  final UserProfileModel profile;
  final ParagemModel paragem;
  final List<VehicleModel> vehicles;
  final List<VoyageModel> voyages;
  final Future<void> Function(VehicleModel vehicle, bool isNew) onSaveVehicle;
  final Future<void> Function(VehicleModel vehicle) onDeactivateVehicle;
  final Future<void> Function(VoyageModel voyage, bool isNew) onSaveVoyage;
  final Future<void> Function(VoyageModel voyage) onCancelVoyage;
  final Future<void> Function(ParagemModel updated) onUpdateParagem;
  final Future<void> Function() onSignOut;

  @override
  State<ParagemDashboardPage> createState() => _ParagemDashboardPageState();
}

class _ParagemDashboardPageState extends State<ParagemDashboardPage> {
  _ParagemMenu _current = _ParagemMenu.visaoGeral;
  final _scaffoldKey = GlobalKey<ScaffoldState>();

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.sizeOf(context).width >= 900;
    final activeVehicles =
        widget.vehicles.where((v) => v.estado == VehicleState.ativo).length;
    final activeVoyages = widget.voyages
        .where(
          (v) =>
              v.estado == VoyageState.ativa ||
              v.estado == VoyageState.programada ||
              v.estado == VoyageState.emAndamento,
        )
        .length;

    final body = SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          CurvedGreenHeader(
            title: 'Guiné-Go',
            leading: isWide
                ? const SizedBox.shrink()
                : IconButton(
                    onPressed: () => _scaffoldKey.currentState?.openDrawer(),
                    icon: const Icon(Icons.menu_rounded),
                  ),
            trailing: CircleAvatar(
              radius: 17,
              backgroundColor: Colors.white.withValues(alpha: 0.2),
              child: const Icon(Icons.person_outline_rounded, color: Colors.white),
            ),
            bottomContent: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Bem-vindo(a),',
                        style: TextStyle(color: Colors.white70, fontSize: 13),
                      ),
                      Text(
                        widget.paragem.responsavelNome,
                        style: const TextStyle(
                          color: AppColors.flagYellow,
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        '${widget.paragem.nome} · ${widget.paragem.rota}',
                        style: const TextStyle(color: Colors.white, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                const GuineGoBusEmblem(width: 92),
              ],
            ),
          ),

          if (_current == _ParagemMenu.visaoGeral) ...[
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
              child: Row(
                children: [
                  Expanded(
                    child: _KpiCard(
                      icon: Icons.directions_bus_filled_rounded,
                      iconColor: AppColors.primary,
                      title: 'Veículos Ativos',
                      value: activeVehicles.toString(),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: _KpiCard(
                      icon: Icons.departure_board_rounded,
                      iconColor: AppColors.info,
                      title: 'Viagens Ativas',
                      value: activeVoyages.toString(),
                    ),
                  ),
                ],
              ),
            ),
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 6, 16, 10),
              child: Text(
                'Ações Rápidas',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary,
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: GridView.count(
                crossAxisCount: isWide ? 4 : 2,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisSpacing: 12,
                mainAxisSpacing: 12,
                childAspectRatio: 1.35,
                children: [
                  _QuickActionCard(
                    icon: Icons.add_rounded,
                    color: AppColors.primary,
                    label: 'Gerir Veículos',
                    onTap: () => setState(() => _current = _ParagemMenu.veiculos),
                  ),
                  _QuickActionCard(
                    icon: Icons.directions_bus_rounded,
                    color: AppColors.info,
                    label: 'Gerir Viagens',
                    onTap: () => setState(() => _current = _ParagemMenu.viagens),
                  ),
                  _QuickActionCard(
                    icon: Icons.storefront_rounded,
                    color: AppColors.warning,
                    label: 'Minha Paragem',
                    onTap: () => setState(() => _current = _ParagemMenu.minhaParagem),
                  ),
                  _QuickActionCard(
                    icon: Icons.notifications_active_rounded,
                    color: AppColors.purple,
                    label: 'Notificações',
                    onTap: () => setState(() => _current = _ParagemMenu.notificacoes),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
          ] else if (_current == _ParagemMenu.minhaParagem) ...[
            _MinhaParagemSection(
              paragem: widget.paragem,
              onSave: widget.onUpdateParagem,
            ),
          ] else if (_current == _ParagemMenu.veiculos) ...[
            VehiclesPage(
              paragemId: widget.paragem.id,
              vehicles: widget.vehicles,
              onSaveVehicle: widget.onSaveVehicle,
              onDeactivateVehicle: widget.onDeactivateVehicle,
            ),
          ] else if (_current == _ParagemMenu.viagens) ...[
            VoyagesPage(
              paragemId: widget.paragem.id,
              defaultDestino: widget.paragem.cidadeDestino,
              vehicles: widget.vehicles,
              voyages: widget.voyages,
              onSaveVoyage: widget.onSaveVoyage,
              onCancelVoyage: widget.onCancelVoyage,
            ),
          ] else if (_current == _ParagemMenu.notificacoes) ...[
            Padding(
              padding: const EdgeInsets.all(16),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'Notificações da Paragem',
                        style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 10),
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const CircleAvatar(
                          backgroundColor: AppColors.surfaceTint,
                          child: Icon(Icons.verified_rounded, color: AppColors.primary),
                        ),
                        title: const Text('Paragem aprovada'),
                        subtitle: Text(
                          '${widget.paragem.nome} está ativa para operar a rota ${widget.paragem.rota}.',
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ] else if (_current == _ParagemMenu.perfil) ...[
            Padding(
              padding: const EdgeInsets.all(16),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(20),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Text(
                        'Perfil do Gestor da Paragem',
                        style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                      ),
                      const SizedBox(height: 12),
                      Text('Responsável: ${widget.profile.fullName}'),
                      Text('Telefone: ${widget.paragem.telefone}'),
                      Text('Paragem: ${widget.paragem.nome} (${widget.paragem.rota})'),
                      const SizedBox(height: 18),
                      OutlinedButton.icon(
                        onPressed: widget.onSignOut,
                        icon: const Icon(Icons.logout_rounded),
                        label: const Text('Terminar Sessão'),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );

    final bottomNavIndex = switch (_current) {
      _ParagemMenu.visaoGeral => 0,
      _ParagemMenu.veiculos => 1,
      _ParagemMenu.viagens => 2,
      _ => 3,
    };

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.background,
      drawer: isWide
          ? null
          : Drawer(
              child: ListView(
                padding: EdgeInsets.zero,
                children: [
                  DrawerHeader(
                    decoration: const BoxDecoration(color: AppColors.primaryDark),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        Text(
                          widget.paragem.nome,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 18,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        Text(
                          widget.paragem.rota,
                          style: const TextStyle(color: Colors.white70, fontSize: 13),
                        ),
                      ],
                    ),
                  ),
                  _DrawerTile(
                    icon: Icons.home_rounded,
                    label: 'Visão Geral',
                    onTap: () {
                      setState(() => _current = _ParagemMenu.visaoGeral);
                      Navigator.pop(context);
                    },
                  ),
                  _DrawerTile(
                    icon: Icons.storefront_rounded,
                    label: 'Minha Paragem',
                    onTap: () {
                      setState(() => _current = _ParagemMenu.minhaParagem);
                      Navigator.pop(context);
                    },
                  ),
                  _DrawerTile(
                    icon: Icons.directions_bus_rounded,
                    label: 'Veículos',
                    onTap: () {
                      setState(() => _current = _ParagemMenu.veiculos);
                      Navigator.pop(context);
                    },
                  ),
                  _DrawerTile(
                    icon: Icons.route_rounded,
                    label: 'Viagens',
                    onTap: () {
                      setState(() => _current = _ParagemMenu.viagens);
                      Navigator.pop(context);
                    },
                  ),
                  _DrawerTile(
                    icon: Icons.notifications_rounded,
                    label: 'Notificações',
                    onTap: () {
                      setState(() => _current = _ParagemMenu.notificacoes);
                      Navigator.pop(context);
                    },
                  ),
                  _DrawerTile(
                    icon: Icons.person_rounded,
                    label: 'Perfil',
                    onTap: () {
                      setState(() => _current = _ParagemMenu.perfil);
                      Navigator.pop(context);
                    },
                  ),
                  const Divider(),
                  _DrawerTile(
                    icon: Icons.logout_rounded,
                    label: 'Terminar Sessão',
                    onTap: widget.onSignOut,
                  ),
                ],
              ),
            ),
      body: isWide
          ? Row(
              children: [
                NavigationRail(
                  selectedIndex: _current.index,
                  onDestinationSelected: (i) =>
                      setState(() => _current = _ParagemMenu.values[i]),
                  extended: true,
                  trailing: Padding(
                    padding: const EdgeInsets.only(bottom: 16),
                    child: TextButton.icon(
                      onPressed: widget.onSignOut,
                      icon: const Icon(Icons.logout_rounded),
                      label: const Text('Terminar Sessão'),
                    ),
                  ),
                  destinations: const [
                    NavigationRailDestination(
                      icon: Icon(Icons.home_outlined),
                      label: Text('Visão Geral'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.storefront_outlined),
                      label: Text('Minha Paragem'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.directions_bus_outlined),
                      label: Text('Veículos'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.route_outlined),
                      label: Text('Viagens'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.notifications_outlined),
                      label: Text('Notificações'),
                    ),
                    NavigationRailDestination(
                      icon: Icon(Icons.person_outlined),
                      label: Text('Perfil'),
                    ),
                  ],
                ),
                Expanded(child: body),
              ],
            )
          : body,
      bottomNavigationBar: isWide
          ? null
          : NavigationBar(
              selectedIndex: bottomNavIndex,
              onDestinationSelected: (idx) {
                setState(() {
                  _current = switch (idx) {
                    0 => _ParagemMenu.visaoGeral,
                    1 => _ParagemMenu.veiculos,
                    2 => _ParagemMenu.viagens,
                    _ => _ParagemMenu.perfil,
                  };
                });
              },
              destinations: const [
                NavigationDestination(icon: Icon(Icons.home_rounded), label: 'Início'),
                NavigationDestination(
                  icon: Icon(Icons.directions_bus_rounded),
                  label: 'Veículos',
                ),
                NavigationDestination(icon: Icon(Icons.route_rounded), label: 'Viagens'),
                NavigationDestination(icon: Icon(Icons.person_rounded), label: 'Perfil'),
              ],
            ),
    );
  }
}

class _MinhaParagemSection extends StatefulWidget {
  const _MinhaParagemSection({required this.paragem, required this.onSave});
  final ParagemModel paragem;
  final Future<void> Function(ParagemModel updated) onSave;

  @override
  State<_MinhaParagemSection> createState() => _MinhaParagemSectionState();
}

class _MinhaParagemSectionState extends State<_MinhaParagemSection> {
  late final TextEditingController _nomeCtrl;
  late final TextEditingController _aberturaCtrl;
  late final TextEditingController _fechoCtrl;
  late String _cidadeOrigem;
  late String _cidadeDestino;

  @override
  void initState() {
    super.initState();
    _nomeCtrl = TextEditingController(text: widget.paragem.nome);
    _aberturaCtrl = TextEditingController(text: widget.paragem.horarioAbertura);
    _fechoCtrl = TextEditingController(text: widget.paragem.horarioFecho);
    _cidadeOrigem = widget.paragem.cidadeOrigem;
    _cidadeDestino = widget.paragem.cidadeDestino;
  }

  @override
  void dispose() {
    _nomeCtrl.dispose();
    _aberturaCtrl.dispose();
    _fechoCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.all(16),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Minha Paragem',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _nomeCtrl,
                decoration: const InputDecoration(labelText: 'Nome da Paragem'),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _cidadeOrigem,
                decoration: const InputDecoration(labelText: 'Cidade de Localização'),
                items: AppCities.iniciais
                    .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                    .toList(),
                onChanged: (v) => setState(() => _cidadeOrigem = v ?? _cidadeOrigem),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: _cidadeDestino,
                decoration: const InputDecoration(labelText: 'Cidade de Destino'),
                items: AppCities.iniciais
                    .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                    .toList(),
                onChanged: (v) => setState(() => _cidadeDestino = v ?? _cidadeDestino),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _aberturaCtrl,
                      decoration: const InputDecoration(labelText: 'Abertura'),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _fechoCtrl,
                      decoration: const InputDecoration(labelText: 'Fecho'),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () async {
                  if (_cidadeOrigem == _cidadeDestino) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text(
                          'A cidade de destino deve ser diferente da cidade de localização.',
                        ),
                      ),
                    );
                    return;
                  }
                  await widget.onSave(
                    widget.paragem.copyWith(
                      nome: _nomeCtrl.text.trim(),
                      cidadeOrigem: _cidadeOrigem,
                      cidadeDestino: _cidadeDestino,
                      horarioAbertura: _aberturaCtrl.text.trim(),
                      horarioFecho: _fechoCtrl.text.trim(),
                    ),
                  );
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(
                        content: Text('Dados da paragem atualizados com sucesso.'),
                      ),
                    );
                  }
                },
                child: const Text('Guardar Alterações'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _KpiCard extends StatelessWidget {
  const _KpiCard({
    required this.icon,
    required this.iconColor,
    required this.title,
    required this.value,
  });

  final IconData icon;
  final Color iconColor;
  final String title;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          children: [
            Icon(icon, color: iconColor, size: 30),
            const SizedBox(height: 8),
            Text(
              title,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 6),
            Text(
              value,
              style: const TextStyle(
                fontSize: 28,
                fontWeight: FontWeight.w800,
                color: AppColors.textPrimary,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _QuickActionCard extends StatelessWidget {
  const _QuickActionCard({
    required this.icon,
    required this.color,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final Color color;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: InkWell(
        borderRadius: BorderRadius.circular(24),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              CircleAvatar(
                radius: 22,
                backgroundColor: color,
                child: Icon(icon, color: Colors.white),
              ),
              const SizedBox(height: 10),
              Text(
                label,
                textAlign: TextAlign.center,
                style: const TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w700,
                  color: AppColors.textPrimary,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DrawerTile extends StatelessWidget {
  const _DrawerTile({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  final IconData icon;
  final String label;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return ListTile(
      leading: Icon(icon, color: AppColors.primaryDark),
      title: Text(label, style: const TextStyle(fontWeight: FontWeight.w600)),
      onTap: onTap,
    );
  }
}
