import 'package:flutter/material.dart';
import '../../../core/constants/app_cities.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/widgets/guine_go_brand.dart';
import '../../../models/paragem_model.dart';
import '../../../models/user_model.dart';
import '../../../models/vehicle_model.dart';
import '../../../models/voyage_model.dart';

enum _AdminSection {
  painelPrincipal('Painel Principal', Icons.home_rounded),
  paragens('Paragens', Icons.directions_bus_rounded),
  viagens('Viagens', Icons.departure_board_rounded),
  veiculos('Veículos', Icons.directions_car_rounded),
  utilizadores('Utilizadores', Icons.group_rounded),
  relatorios('Relatórios', Icons.bar_chart_rounded),
  definicoes('Definições', Icons.settings_rounded),
  notificacoes('Notificações', Icons.notifications_rounded),
  ajuda('Ajuda', Icons.help_outline_rounded);

  const _AdminSection(this.label, this.icon);
  final String label;
  final IconData icon;
}

class AdminDashboardPage extends StatefulWidget {
  const AdminDashboardPage({
    super.key,
    required this.paragens,
    required this.activeVoyagesCount,
    required this.onChangeStatus,
    required this.onLogValidation,
    required this.onSignOut,
    this.trashedParagens = const [],
    this.vehicles = const [],
    this.voyages = const [],
    this.users = const [],
    this.activityLogs = const [],
    this.adminName = 'Administrador',
    this.adminEmail = 'admin@guine-go.gw',
    this.onRestoreParagem,
    this.onPermanentDeleteParagem,
    this.onDeleteActivityLog,
    this.onClearActivityLogs,
  });

  final List<ParagemModel> paragens;
  final List<ParagemModel> trashedParagens;
  final List<VehicleModel> vehicles;
  final List<VoyageModel> voyages;
  final List<UserProfileModel> users;
  final List<Map<String, dynamic>> activityLogs;
  final int activeVoyagesCount;
  final String adminName;
  final String adminEmail;
  final Future<void> Function(
    ParagemModel paragem,
    ParagemStatus status,
    String? motivo,
  ) onChangeStatus;
  final Future<void> Function(
    ParagemModel paragem,
    String resultado,
    String observacoes,
  ) onLogValidation;
  final Future<void> Function(ParagemModel paragem)? onRestoreParagem;
  final Future<void> Function(ParagemModel paragem)? onPermanentDeleteParagem;
  final Future<void> Function(String logId)? onDeleteActivityLog;
  final Future<void> Function()? onClearActivityLogs;
  final Future<void> Function() onSignOut;

  @override
  State<AdminDashboardPage> createState() => _AdminDashboardPageState();
}

class _AdminDashboardPageState extends State<AdminDashboardPage> {
  final GlobalKey<ScaffoldState> _scaffoldKey = GlobalKey<ScaffoldState>();
  _AdminSection _section = _AdminSection.painelPrincipal;
  bool _sidebarCollapsed = false;

  // Paragens filters & sub-tabs (0 = Ativas, 1 = Validação Telefónica, 2 = Lixo / Histórico)
  int _paragensSubTab = 0;
  String _search = '';
  ParagemStatus? _statusFilter;
  String _cityFilter = 'Todas';

  Color _statusColor(ParagemStatus status) {
    return switch (status) {
      ParagemStatus.approved => AppColors.success,
      ParagemStatus.pending => AppColors.warning,
      ParagemStatus.suspended => AppColors.warning,
      ParagemStatus.rejected => AppColors.danger,
      ParagemStatus.blocked => AppColors.danger,
    };
  }

  List<ParagemModel> get _activeParagens =>
      widget.paragens.where((p) => !p.isTrashed).toList();

  List<ParagemModel> get _trashedParagens {
    if (widget.trashedParagens.isNotEmpty) return widget.trashedParagens;
    return widget.paragens.where((p) => p.isTrashed).toList();
  }

  Future<void> _confirmSignOut() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text('Terminar Sessão Master'),
        content: const Text(
          'Tem a certeza que deseja sair do Painel de Administração Master?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Sair'),
          ),
        ],
      ),
    );
    if (confirmed == true) {
      await widget.onSignOut();
    }
  }

  Future<void> _openRejectDialog(ParagemModel paragem) async {
    final motivoCtrl = TextEditingController(text: 'Dados não confirmados');
    final formKey = GlobalKey<FormState>();

    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: Text('Rejeitar ${paragem.nome}'),
        content: Form(
          key: formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Ao rejeitar, a paragem sai da lista ativa e é enviada para o Lixo / Histórico.',
                style: TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: motivoCtrl,
                maxLines: 2,
                decoration: const InputDecoration(
                  labelText: 'Motivo da rejeição *',
                ),
                validator: (v) =>
                    (v == null || v.trim().length < 3) ? 'Indique o motivo.' : null,
              ),
            ],
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
            onPressed: () {
              if (formKey.currentState?.validate() ?? false) {
                Navigator.of(ctx).pop(true);
              }
            },
            child: const Text('Rejeitar e Enviar ao Lixo'),
          ),
        ],
      ),
    );

    if (confirmed == true) {
      await widget.onChangeStatus(
        paragem,
        ParagemStatus.rejected,
        motivoCtrl.text.trim(),
      );
    }
  }

  Future<void> _confirmPermanentDelete(ParagemModel paragem) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text('Apagar Definitivamente'),
        content: Text(
          'Deseja apagar permanentemente "${paragem.nome}" e todos os seus dados do Lixo?',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancelar'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: AppColors.danger),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Apagar'),
          ),
        ],
      ),
    );
    if (confirmed == true && widget.onPermanentDeleteParagem != null) {
      await widget.onPermanentDeleteParagem!(paragem);
    }
  }

  Future<void> _openValidationDialog(ParagemModel paragem) async {
    final obsCtrl = TextEditingController();
    var resultado = 'CONFIRMADO';

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: Text('Validar ${paragem.nome}'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('Telefone: ${paragem.telefone}'),
              Text('Rota: ${paragem.rota}'),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                value: resultado,
                decoration: const InputDecoration(labelText: 'Resultado da chamada'),
                items: const [
                  DropdownMenuItem(value: 'CONFIRMADO', child: Text('Confirmado')),
                  DropdownMenuItem(value: 'SEM_RESPOSTA', child: Text('Sem resposta')),
                  DropdownMenuItem(
                    value: 'NUMERO_INCORRETO',
                    child: Text('Número incorreto'),
                  ),
                ],
                onChanged: (v) => setDialogState(() => resultado = v ?? resultado),
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: obsCtrl,
                maxLines: 2,
                decoration: const InputDecoration(labelText: 'Observações'),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
            ),
            ElevatedButton(
              onPressed: () async {
                await widget.onLogValidation(paragem, resultado, obsCtrl.text.trim());
                if (ctx.mounted) Navigator.of(ctx).pop();
              },
              child: const Text('Registar Chamada'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildSidebar({required bool isDrawer}) {
    final collapsed = !isDrawer && _sidebarCollapsed;
    final pendingCount =
        _activeParagens.where((p) => p.status == ParagemStatus.pending).length;

    return AnimatedContainer(
      duration: const Duration(milliseconds: 200),
      width: collapsed ? 76 : 256,
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [AppColors.primaryDark, Color(0xFF06632C), AppColors.primary],
        ),
      ),
      child: Column(
        children: [
          const SizedBox(height: 18),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14),
            child: Column(
              children: [
                GuineGoBusEmblem(width: collapsed ? 44 : 68),
                if (!collapsed) ...[
                  const SizedBox(height: 8),
                  RichText(
                    text: const TextSpan(
                      style: TextStyle(fontSize: 22, fontWeight: FontWeight.w900),
                      children: [
                        TextSpan(text: 'Guiné-', style: TextStyle(color: Colors.white)),
                        TextSpan(
                          text: 'Go',
                          style: TextStyle(color: AppColors.flagYellow),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 2),
                  const Text(
                    'Viajar é mais fácil na Guiné-Bissau.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: Colors.white70, fontSize: 11),
                  ),
                ],
              ],
            ),
          ),
          const SizedBox(height: 16),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              children: [
                ..._AdminSection.values.map((item) {
                  final active = _section == item;
                  final badge = item == _AdminSection.notificacoes && pendingCount > 0
                      ? pendingCount
                      : null;
                  return Padding(
                    padding: const EdgeInsets.only(bottom: 4),
                    child: Material(
                      color: active
                          ? AppColors.primaryLight.withValues(alpha: 0.95)
                          : Colors.transparent,
                      borderRadius: BorderRadius.circular(14),
                      child: InkWell(
                        borderRadius: BorderRadius.circular(14),
                        onTap: () {
                          setState(() => _section = item);
                          if (isDrawer) Navigator.of(context).pop();
                        },
                        child: Padding(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 11,
                          ),
                          child: Row(
                            mainAxisAlignment: collapsed
                                ? MainAxisAlignment.center
                                : MainAxisAlignment.start,
                            children: [
                              Icon(item.icon, color: Colors.white, size: 20),
                              if (!collapsed) ...[
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    item.label,
                                    style: TextStyle(
                                      color: Colors.white,
                                      fontSize: 13.5,
                                      fontWeight:
                                          active ? FontWeight.w700 : FontWeight.w500,
                                    ),
                                  ),
                                ),
                                if (badge != null)
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 7,
                                      vertical: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.flagRed,
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      '$badge',
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontSize: 11,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                              ],
                            ],
                          ),
                        ),
                      ),
                    ),
                  );
                }),
                const SizedBox(height: 6),
                Material(
                  color: Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                  child: InkWell(
                    borderRadius: BorderRadius.circular(14),
                    onTap: _confirmSignOut,
                    child: Padding(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 11,
                      ),
                      child: Row(
                        mainAxisAlignment: collapsed
                            ? MainAxisAlignment.center
                            : MainAxisAlignment.start,
                        children: [
                          const Icon(Icons.logout_rounded, color: Colors.white, size: 20),
                          if (!collapsed) ...[
                            const SizedBox(width: 12),
                            const Text(
                              'Sair',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 13.5,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const GuineGoFlagRibbonBottom(),
        ],
      ),
    );
  }

  Widget _buildTopBar(bool isWide) {
    return Container(
      height: 68,
      padding: const EdgeInsets.symmetric(horizontal: 18),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(bottom: BorderSide(color: AppColors.border)),
      ),
      child: Row(
        children: [
          IconButton(
            onPressed: () {
              if (isWide) {
                setState(() => _sidebarCollapsed = !_sidebarCollapsed);
              } else {
                _scaffoldKey.currentState?.openDrawer();
              }
            },
            icon: const Icon(Icons.menu_rounded),
            tooltip: 'Alternar Menu',
          ),
          const SizedBox(width: 6),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                RichText(
                  text: const TextSpan(
                    style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
                    children: [
                      TextSpan(
                        text: 'Guiné-',
                        style: TextStyle(color: AppColors.primaryDark),
                      ),
                      TextSpan(
                        text: 'Go',
                        style: TextStyle(color: AppColors.textPrimary),
                      ),
                    ],
                  ),
                ),
                const Text(
                  'Painel de Administração Master',
                  style: TextStyle(fontSize: 11.5, color: AppColors.textSecondary),
                ),
              ],
            ),
          ),
          if (isWide) ...[
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 7),
              decoration: BoxDecoration(
                color: AppColors.surfaceTint,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: AppColors.primary.withValues(alpha: 0.25),
                ),
              ),
              child: const Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  CircleAvatar(radius: 5, backgroundColor: AppColors.success),
                  SizedBox(width: 8),
                  Text(
                    'Sistema Online',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                      color: AppColors.primaryDark,
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(width: 14),
          ],
          // Apenas o logótipo oficial — sem foto humana do administrador
          const GuineGoBusEmblem(width: 38),
          if (isWide) ...[
            const SizedBox(width: 10),
            Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  widget.adminName,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                    color: AppColors.textPrimary,
                  ),
                ),
                Text(
                  widget.adminEmail,
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _buildInicio(bool isWide) {
    final activeStops = _activeParagens;
    final pendingCount =
        activeStops.where((p) => p.status == ParagemStatus.pending).length;
    final activeVehicles =
        widget.vehicles.where((v) => v.estado == VehicleState.ativo).length;
    final usersCount =
        widget.users.isNotEmpty ? widget.users.length : activeStops.length + 1;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        // Welcome Banner
        Container(
          padding: const EdgeInsets.all(22),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(22),
            gradient: const LinearGradient(
              colors: [AppColors.primaryDark, AppColors.primary, AppColors.primaryLight],
            ),
          ),
          child: Row(
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Bem-vindo(a), Administrador!',
                      style: TextStyle(
                        color: Colors.white,
                        fontSize: 22,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Juntos por uma mobilidade melhor na Guiné-Bissau.',
                      style: TextStyle(color: Colors.white70, fontSize: 13.5),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              const GuineGoBusEmblem(width: 72),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // 4 KPI Cards (Sem Pagamentos — Veículos Registados no 4º cartão)
        GridView.count(
          crossAxisCount: isWide ? 4 : 2,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          crossAxisSpacing: 12,
          mainAxisSpacing: 12,
          childAspectRatio: isWide ? 1.85 : 1.45,
          children: [
            _GradientKpiCard(
              gradient: const [Color(0xFF0A8738), Color(0xFF14B04D)],
              icon: Icons.storefront_rounded,
              value: '${activeStops.length}',
              title: 'Paragens Cadastradas',
              subtitle: '$pendingCount pendente(s)',
            ),
            _GradientKpiCard(
              gradient: const [Color(0xFF1565C0), Color(0xFF2196F3)],
              icon: Icons.departure_board_rounded,
              value: '${widget.activeVoyagesCount}',
              title: 'Viagens Ativas',
              subtitle: '${widget.voyages.length} registadas',
            ),
            _GradientKpiCard(
              gradient: const [Color(0xFFE0A800), Color(0xFFF6C218)],
              icon: Icons.group_rounded,
              value: '$usersCount',
              title: 'Utilizadores',
              subtitle: 'Admin + Gestores',
              darkText: true,
            ),
            _GradientKpiCard(
              gradient: const [Color(0xFF6D28D9), Color(0xFF9333EA)],
              icon: Icons.directions_bus_rounded,
              value: '${widget.vehicles.length}',
              title: 'Veículos Registados',
              subtitle: '$activeVehicles ativo(s)',
            ),
          ],
        ),
        const SizedBox(height: 16),

        // Ações Rápidas + Últimas Atividades
        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Ações Rápidas',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                    ),
                    if (pendingCount > 0)
                      StatusBadge(
                        label: '$pendingCount pendente(s)',
                        color: AppColors.warning,
                      ),
                  ],
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 10,
                  runSpacing: 10,
                  children: [
                    _QuickActionChip(
                      icon: Icons.storefront_rounded,
                      color: AppColors.primary,
                      label: 'Gerir Paragens',
                      onTap: () => setState(() => _section = _AdminSection.paragens),
                    ),
                    _QuickActionChip(
                      icon: Icons.phone_in_talk_rounded,
                      color: AppColors.info,
                      label: 'Validação Telefónica',
                      onTap: () => setState(() {
                        _section = _AdminSection.paragens;
                        _paragensSubTab = 1;
                      }),
                    ),
                    _QuickActionChip(
                      icon: Icons.delete_sweep_rounded,
                      color: AppColors.danger,
                      label: 'Lixo / Histórico (${_trashedParagens.length})',
                      onTap: () => setState(() {
                        _section = _AdminSection.paragens;
                        _paragensSubTab = 2;
                      }),
                    ),
                    _QuickActionChip(
                      icon: Icons.bar_chart_rounded,
                      color: AppColors.warning,
                      label: 'Ver Relatórios',
                      onTap: () => setState(() => _section = _AdminSection.relatorios),
                    ),
                    _QuickActionChip(
                      icon: Icons.settings_rounded,
                      color: AppColors.purple,
                      label: 'Configurações',
                      onTap: () => setState(() => _section = _AdminSection.definicoes),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),

        Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Últimas Atividades',
                      style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                    ),
                    TextButton(
                      onPressed: () => setState(() {
                        _section = _AdminSection.paragens;
                        _paragensSubTab = 2;
                      }),
                      child: const Text('Ver Lixo / Histórico →'),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                if (widget.activityLogs.isEmpty)
                  const Text(
                    'Sem atividades registadas recentemente.',
                    style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                  )
                else
                  ...widget.activityLogs.take(5).map(
                        (log) => ListTile(
                          dense: true,
                          contentPadding: EdgeInsets.zero,
                          leading: const Icon(
                            Icons.history_rounded,
                            color: AppColors.primary,
                            size: 20,
                          ),
                          title: Text(
                            log['descricao']?.toString() ??
                                log['acao']?.toString() ??
                                'Registo',
                            style: const TextStyle(fontSize: 13),
                          ),
                          subtitle: Text(
                            log['created_at']?.toString() ?? '',
                            style: const TextStyle(fontSize: 11),
                          ),
                        ),
                      ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _buildParagensSection() {
    final active = _activeParagens;
    final filtered = active.where((p) {
      if (_statusFilter != null && p.status != _statusFilter) return false;
      if (_cityFilter != 'Todas' &&
          p.cidadeOrigem != _cityFilter &&
          p.cidadeDestino != _cityFilter) {
        return false;
      }
      if (_search.trim().isEmpty) return true;
      final q = _search.toLowerCase();
      return p.nome.toLowerCase().contains(q) ||
          p.responsavelNome.toLowerCase().contains(q) ||
          p.telefone.toLowerCase().contains(q);
    }).toList();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: [
            ChoiceChip(
              label: Text('Paragens Ativas (${active.length})'),
              selected: _paragensSubTab == 0,
              onSelected: (_) => setState(() => _paragensSubTab = 0),
            ),
            ChoiceChip(
              label: Text(
                'Validação Telefónica (${active.where((p) => p.status == ParagemStatus.pending).length})',
              ),
              selected: _paragensSubTab == 1,
              onSelected: (_) => setState(() => _paragensSubTab = 1),
            ),
            ChoiceChip(
              label: Text('Lixo / Histórico (${_trashedParagens.length})'),
              selected: _paragensSubTab == 2,
              onSelected: (_) => setState(() => _paragensSubTab = 2),
            ),
          ],
        ),
        const SizedBox(height: 14),

        if (_paragensSubTab == 0) ...[
          TextField(
            decoration: const InputDecoration(
              prefixIcon: Icon(Icons.search_rounded),
              hintText: 'Pesquisar paragem, responsável ou telefone...',
            ),
            onChanged: (v) => setState(() => _search = v),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Todas'),
                selected: _statusFilter == null,
                onSelected: (_) => setState(() => _statusFilter = null),
              ),
              ...ParagemStatus.values
                  .where((st) => st != ParagemStatus.rejected)
                  .map(
                    (st) => ChoiceChip(
                      label: Text(st.label),
                      selected: _statusFilter == st,
                      onSelected: (_) => setState(() => _statusFilter = st),
                    ),
                  ),
              const SizedBox(width: 8),
              ...['Todas', ...AppCities.iniciais].map(
                (city) => FilterChip(
                  label: Text(city),
                  selected: _cityFilter == city,
                  onSelected: (_) => setState(() => _cityFilter = city),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (filtered.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Center(
                  child: Text(
                    'Nenhuma paragem ativa encontrada com os filtros aplicados.',
                  ),
                ),
              ),
            )
          else
            ...filtered.map(
              (p) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Card(
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Expanded(
                              child: Text(
                                p.nome,
                                style: const TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                            StatusBadge(
                              label: p.status.label,
                              color: _statusColor(p.status),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text('Rota: ${p.rota} · ${p.responsavelNome}'),
                        Text('Telefone: ${p.telefone}'),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          runSpacing: 6,
                          children: [
                            OutlinedButton(
                              style: OutlinedButton.styleFrom(
                                minimumSize: const Size(0, 36),
                              ),
                              onPressed: () => _openValidationDialog(p),
                              child: const Text('Registar Chamada'),
                            ),
                            if (p.status != ParagemStatus.approved)
                              FilledButton(
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppColors.success,
                                ),
                                onPressed: () => widget.onChangeStatus(
                                  p,
                                  ParagemStatus.approved,
                                  'Aprovado após verificação Master',
                                ),
                                child: const Text('Aprovar'),
                              ),
                            if (p.status == ParagemStatus.pending ||
                                p.status == ParagemStatus.suspended)
                              FilledButton(
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppColors.danger,
                                ),
                                onPressed: () => _openRejectDialog(p),
                                child: const Text('Rejeitar → Lixo'),
                              ),
                            if (p.status == ParagemStatus.approved)
                              TextButton(
                                onPressed: () => widget.onChangeStatus(
                                  p,
                                  ParagemStatus.suspended,
                                  'Suspensão administrativa',
                                ),
                                child: const Text('Suspender'),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
        ] else if (_paragensSubTab == 1) ...[
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Validações Telefónicas Pendentes',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'A validação telefónica nunca aprova automaticamente uma paragem. Registe a chamada e decida a aprovação ou rejeição.',
                    style: TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                  ),
                  const SizedBox(height: 14),
                  ...active
                      .where((p) => p.status == ParagemStatus.pending)
                      .map(
                        (p) => ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(p.nome),
                          subtitle: Text('${p.responsavelNome} · ${p.telefone}'),
                          trailing: FilledButton(
                            onPressed: () => _openValidationDialog(p),
                            child: const Text('Validar'),
                          ),
                        ),
                      ),
                ],
              ),
            ),
          ),
        ] else ...[
          // Lixo / Histórico com Restaurar e Apagar
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Lixo de Paragens Rejeitadas',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Paragens rejeitadas saem do módulo operacional e permanecem aqui até serem restauradas ou apagadas definitivamente.',
                    style: TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                  ),
                  const SizedBox(height: 12),
                  if (_trashedParagens.isEmpty)
                    const Text(
                      'Nenhuma paragem rejeitada no lixo.',
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    )
                  else
                    ..._trashedParagens.map(
                      (p) => ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text('${p.nome} (${p.rota})'),
                        subtitle: Text(
                          'Motivo: ${p.statusMotivo ?? 'Não especificado'} · ${p.telefone}',
                        ),
                        trailing: Wrap(
                          spacing: 8,
                          children: [
                            if (widget.onRestoreParagem != null)
                              OutlinedButton(
                                onPressed: () => widget.onRestoreParagem!(p),
                                child: const Text('Restaurar'),
                              ),
                            if (widget.onPermanentDeleteParagem != null)
                              FilledButton(
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppColors.danger,
                                ),
                                onPressed: () => _confirmPermanentDelete(p),
                                child: const Text('Apagar'),
                              ),
                          ],
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          Card(
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      const Text(
                        'Histórico de Ações',
                        style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                      if (widget.activityLogs.isNotEmpty &&
                          widget.onClearActivityLogs != null)
                        TextButton.icon(
                          onPressed: () => widget.onClearActivityLogs!(),
                          icon: const Icon(
                            Icons.delete_forever_rounded,
                            color: AppColors.danger,
                          ),
                          label: const Text(
                            'Apagar Tudo',
                            style: TextStyle(color: AppColors.danger),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  if (widget.activityLogs.isEmpty)
                    const Text(
                      'Nenhum registo de histórico encontrado.',
                      style: TextStyle(fontSize: 13, color: AppColors.textSecondary),
                    )
                  else
                    ...widget.activityLogs.map((log) {
                      final logId = log['id']?.toString() ?? '';
                      return ListTile(
                        dense: true,
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          log['descricao']?.toString() ??
                              log['acao']?.toString() ??
                              '',
                        ),
                        subtitle: Text(log['created_at']?.toString() ?? ''),
                        trailing: widget.onDeleteActivityLog != null && logId.isNotEmpty
                            ? IconButton(
                                icon: const Icon(
                                  Icons.delete_outline_rounded,
                                  color: AppColors.danger,
                                ),
                                tooltip: 'Apagar do histórico',
                                onPressed: () => widget.onDeleteActivityLog!(logId),
                              )
                            : null,
                      );
                    }),
                ],
              ),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildBody(bool isWide) {
    return switch (_section) {
      _AdminSection.painelPrincipal => _buildInicio(isWide),
      _AdminSection.paragens => _buildParagensSection(),
      _AdminSection.viagens => Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Gestão Global de Viagens',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 10),
                if (widget.voyages.isEmpty)
                  const Text('Nenhuma viagem registada ainda.')
                else
                  ...widget.voyages.map(
                    (y) => ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('${y.cidadeDestino} · ${y.dataPartida} ${y.horaPartida}'),
                      subtitle: Text(
                        '${y.vehicleMatricula ?? y.vehicleId} · ${y.lugaresDisponiveis}/${y.capacidadeTotal} lugares',
                      ),
                      trailing: StatusBadge(label: y.estado.label, color: AppColors.info),
                    ),
                  ),
              ],
            ),
          ),
        ),
      _AdminSection.veiculos => Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Frota Registada na Plataforma',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 10),
                if (widget.vehicles.isEmpty)
                  const Text('Nenhum veículo registado ainda.')
                else
                  ...widget.vehicles.map(
                    (v) => ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('${v.matricula} · ${v.marca} ${v.modelo}'),
                      subtitle: Text('${v.tipo.label} · ${v.capacidade} lugares'),
                      trailing: StatusBadge(
                        label: v.estado.label,
                        color: v.estado == VehicleState.ativo
                            ? AppColors.success
                            : AppColors.warning,
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      _AdminSection.utilizadores => Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Utilizadores Administrativos (v1.0)',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 6),
                const Text(
                  'Apenas Administrador Master e Gestor da Paragem.',
                  style: TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                ),
                const SizedBox(height: 10),
                ...widget.users.map(
                  (u) => ListTile(
                    contentPadding: EdgeInsets.zero,
                    title: Text(u.fullName),
                    subtitle: Text('${u.role.label} · ${u.phone ?? u.email ?? ''}'),
                    trailing: StatusBadge(label: u.status, color: AppColors.primary),
                  ),
                ),
              ],
            ),
          ),
        ),
      _AdminSection.relatorios => Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Relatórios Operacionais',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 12),
                Text('Paragens ativas: ${_activeParagens.length}'),
                Text('Paragens rejeitadas (no lixo): ${_trashedParagens.length}'),
                Text('Veículos registados: ${widget.vehicles.length}'),
                Text('Viagens ativas: ${widget.activeVoyagesCount}'),
              ],
            ),
          ),
        ),
      _AdminSection.definicoes => Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text(
                  'Definições do Administrador Master',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 10),
                const Text(
                  'Âmbito v1.0 ativo: apenas Área da Paragem e Área da Administração Master (sem Pagamentos e sem área de passageiros).',
                ),
                const SizedBox(height: 16),
                OutlinedButton.icon(
                  onPressed: _confirmSignOut,
                  icon: const Icon(Icons.logout_rounded),
                  label: const Text('Terminar Sessão Master'),
                ),
              ],
            ),
          ),
        ),
      _AdminSection.notificacoes => Card(
          child: Padding(
            padding: const EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Central de Notificações Master',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 10),
                ..._activeParagens
                    .where((p) => p.status == ParagemStatus.pending)
                    .map(
                      (p) => ListTile(
                        contentPadding: EdgeInsets.zero,
                        leading: const Icon(
                          Icons.notifications_active_rounded,
                          color: AppColors.warning,
                        ),
                        title: Text('Novo pedido de paragem: ${p.nome}'),
                        subtitle: Text('${p.rota} · ${p.telefone}'),
                        trailing: TextButton(
                          onPressed: () => setState(() {
                            _section = _AdminSection.paragens;
                            _paragensSubTab = 1;
                          }),
                          child: const Text('Analisar'),
                        ),
                      ),
                    ),
              ],
            ),
          ),
        ),
      _AdminSection.ajuda => const Card(
          child: Padding(
            padding: EdgeInsets.all(18),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Guia Rápido do Administrador Master',
                  style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                SizedBox(height: 10),
                Text(
                  '1. A validação telefónica regista o resultado da chamada mas nunca aprova uma paragem automaticamente.\n'
                  '2. Ao rejeitar uma paragem, ela é removida da lista ativa e movida para Lixo / Histórico.\n'
                  '3. No Lixo / Histórico é possível restaurar paragens ou apagar definitivamente registos e histórico.',
                  style: TextStyle(height: 1.5),
                ),
              ],
            ),
          ),
        ),
    };
  }

  @override
  Widget build(BuildContext context) {
    final isWide = MediaQuery.sizeOf(context).width >= 900;

    return Scaffold(
      key: _scaffoldKey,
      backgroundColor: AppColors.background,
      drawer: isWide ? null : Drawer(child: _buildSidebar(isDrawer: true)),
      body: Row(
        children: [
          if (isWide) _buildSidebar(isDrawer: false),
          Expanded(
            child: Column(
              children: [
                _buildTopBar(isWide),
                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.all(18),
                    child: _buildBody(isWide),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _GradientKpiCard extends StatelessWidget {
  const _GradientKpiCard({
    required this.gradient,
    required this.icon,
    required this.value,
    required this.title,
    required this.subtitle,
    this.darkText = false,
  });

  final List<Color> gradient;
  final IconData icon;
  final String value;
  final String title;
  final String subtitle;
  final bool darkText;

  @override
  Widget build(BuildContext context) {
    final fg = darkText ? const Color(0xFF1F2937) : Colors.white;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(18),
        gradient: LinearGradient(colors: gradient),
        boxShadow: [
          BoxShadow(
            color: gradient.first.withValues(alpha: 0.22),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: darkText
                  ? Colors.black.withValues(alpha: 0.08)
                  : Colors.white.withValues(alpha: 0.2),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(icon, color: fg, size: 24),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  value,
                  style: TextStyle(
                    color: fg,
                    fontSize: 22,
                    fontWeight: FontWeight.w900,
                    height: 1.05,
                  ),
                ),
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: fg.withValues(alpha: 0.92),
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  subtitle,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    color: fg.withValues(alpha: 0.78),
                    fontSize: 11,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _QuickActionChip extends StatelessWidget {
  const _QuickActionChip({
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
    return InkWell(
      borderRadius: BorderRadius.circular(16),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
        decoration: BoxDecoration(
          color: AppColors.inputFill,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            CircleAvatar(
              radius: 16,
              backgroundColor: color,
              child: Icon(icon, color: Colors.white, size: 18),
            ),
            const SizedBox(width: 10),
            Text(
              label,
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}
