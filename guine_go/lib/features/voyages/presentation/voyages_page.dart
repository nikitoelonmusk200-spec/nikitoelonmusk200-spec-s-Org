import 'package:flutter/material.dart';
import '../../../core/constants/app_cities.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/widgets/guine_go_brand.dart';
import '../../../models/vehicle_model.dart';
import '../../../models/voyage_model.dart';

class VoyagesPage extends StatefulWidget {
  const VoyagesPage({
    super.key,
    required this.paragemId,
    required this.defaultDestino,
    required this.vehicles,
    required this.voyages,
    required this.onSaveVoyage,
    required this.onCancelVoyage,
  });

  final String paragemId;
  final String defaultDestino;
  final List<VehicleModel> vehicles;
  final List<VoyageModel> voyages;
  final Future<void> Function(VoyageModel voyage, bool isNew) onSaveVoyage;
  final Future<void> Function(VoyageModel voyage) onCancelVoyage;

  @override
  State<VoyagesPage> createState() => _VoyagesPageState();
}

class _VoyagesPageState extends State<VoyagesPage> {
  Future<void> _openForm([VoyageModel? existing]) async {
    final activeVehicles = widget.vehicles
        .where((v) => v.estado == VehicleState.ativo)
        .toList();
    if (activeVehicles.isEmpty && existing == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Registe primeiro um veículo com estado Ativo.'),
        ),
      );
      return;
    }

    final formKey = GlobalKey<FormState>();
    var selectedVehicleId =
        existing?.vehicleId ?? (activeVehicles.isNotEmpty ? activeVehicles.first.id : '');
    var cidadeDestino = existing?.cidadeDestino ?? widget.defaultDestino;
    var estado = existing?.estado ?? VoyageState.programada;

    final dataCtrl = TextEditingController(
      text: existing?.dataPartida ?? '2026-12-08',
    );
    final horaCtrl = TextEditingController(
      text: existing?.horaPartida ?? '07:30',
    );
    final capCtrl = TextEditingController(
      text: (existing?.capacidadeTotal ??
              activeVehicles
                  .where((v) => v.id == selectedVehicleId)
                  .firstOrNull
                  ?.capacidade ??
              22)
          .toString(),
    );
    final livresCtrl = TextEditingController(
      text: (existing?.lugaresDisponiveis ?? int.tryParse(capCtrl.text) ?? 22).toString(),
    );
    final obsCtrl = TextEditingController(text: existing?.observacoes ?? '');

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: Text(
            existing == null ? 'Programar Viagem' : 'Editar Viagem',
            style: const TextStyle(fontWeight: FontWeight.w800),
          ),
          content: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  DropdownButtonFormField<String>(
                    value: selectedVehicleId,
                    decoration: const InputDecoration(labelText: 'Veículo *'),
                    items: widget.vehicles
                        .map(
                          (v) => DropdownMenuItem(
                            value: v.id,
                            child: Text('${v.matricula} (${v.capacidade} lug.)'),
                          ),
                        )
                        .toList(),
                    onChanged: (v) {
                      if (v == null) return;
                      final chosen = widget.vehicles.firstWhere((e) => e.id == v);
                      setDialogState(() {
                        selectedVehicleId = v;
                        if (existing == null) {
                          capCtrl.text = chosen.capacidade.toString();
                          livresCtrl.text = chosen.capacidade.toString();
                        }
                      });
                    },
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                    value: cidadeDestino,
                    decoration: const InputDecoration(labelText: 'Cidade de destino *'),
                    items: AppCities.iniciais
                        .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                        .toList(),
                    onChanged: (v) =>
                        setDialogState(() => cidadeDestino = v ?? cidadeDestino),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: dataCtrl,
                    decoration: const InputDecoration(labelText: 'Data de partida *'),
                    validator: (v) => v == null || v.isEmpty ? 'Obrigatório' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: horaCtrl,
                    decoration: const InputDecoration(labelText: 'Hora de partida *'),
                    validator: (v) => v == null || v.isEmpty ? 'Obrigatório' : null,
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: TextFormField(
                          controller: capCtrl,
                          keyboardType: TextInputType.number,
                          decoration: const InputDecoration(labelText: 'Capacidade *'),
                          validator: (v) =>
                              (int.tryParse(v ?? '') ?? 0) < 1 ? 'Inválida' : null,
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextFormField(
                          controller: livresCtrl,
                          keyboardType: TextInputType.number,
                          decoration:
                              const InputDecoration(labelText: 'Lugares livres *'),
                          validator: (v) {
                            final cap = int.tryParse(capCtrl.text) ?? 0;
                            final livres = int.tryParse(v ?? '');
                            if (livres == null || livres < 0 || livres > cap) {
                              return '0..$cap';
                            }
                            return null;
                          },
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<VoyageState>(
                    value: estado,
                    decoration: const InputDecoration(labelText: 'Estado da viagem *'),
                    items: VoyageState.values
                        .map((s) => DropdownMenuItem(value: s, child: Text(s.label)))
                        .toList(),
                    onChanged: (v) => setDialogState(() => estado = v ?? estado),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: obsCtrl,
                    maxLines: 2,
                    decoration: const InputDecoration(labelText: 'Observações'),
                  ),
                ],
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Cancelar'),
            ),
            ElevatedButton(
              onPressed: () async {
                if (!formKey.currentState!.validate()) return;
                final vehicle = widget.vehicles
                    .where((v) => v.id == selectedVehicleId)
                    .firstOrNull;
                final model = VoyageModel(
                  id: existing?.id ?? 'VG-${DateTime.now().millisecondsSinceEpoch}',
                  paragemId: widget.paragemId,
                  vehicleId: selectedVehicleId,
                  vehicleMatricula: vehicle?.matricula,
                  cidadeDestino: cidadeDestino,
                  dataPartida: dataCtrl.text.trim(),
                  horaPartida: horaCtrl.text.trim(),
                  capacidadeTotal: int.parse(capCtrl.text.trim()),
                  lugaresDisponiveis: int.parse(livresCtrl.text.trim()),
                  observacoes: obsCtrl.text.trim().isEmpty ? null : obsCtrl.text.trim(),
                  estado: estado,
                );
                await widget.onSaveVoyage(model, existing == null);
                if (ctx.mounted) Navigator.of(ctx).pop();
              },
              child: const Text('Guardar'),
            ),
          ],
        ),
      ),
    );
  }

  Color _stateColor(VoyageState state) {
    return switch (state) {
      VoyageState.ativa => AppColors.success,
      VoyageState.programada => AppColors.info,
      VoyageState.emAndamento => AppColors.warning,
      VoyageState.concluida => AppColors.primaryDark,
      VoyageState.cancelada => AppColors.danger,
    };
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Viagens e Partidas',
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: AppColors.textPrimary,
                ),
              ),
              FilledButton.icon(
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.primary,
                  shape: const StadiumBorder(),
                ),
                onPressed: () => _openForm(),
                icon: const Icon(Icons.add_rounded, size: 18),
                label: const Text('Nova Viagem'),
              ),
            ],
          ),
        ),
        if (widget.voyages.isEmpty)
          const Padding(
            padding: EdgeInsets.all(24),
            child: Card(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Nenhuma viagem programada ainda.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AppColors.textSecondary),
                ),
              ),
            ),
          )
        else
          ListView.separated(
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            padding: const EdgeInsets.fromLTRB(16, 4, 16, 20),
            itemCount: widget.voyages.length,
            separatorBuilder: (_, _) => const SizedBox(height: 10),
            itemBuilder: (context, index) {
              final vg = widget.voyages[index];
              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 44,
                            height: 44,
                            decoration: BoxDecoration(
                              color: AppColors.info.withValues(alpha: 0.12),
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.route_rounded,
                              color: AppColors.info,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  'Destino: ${vg.cidadeDestino}',
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                Text(
                                  '${vg.dataPartida} às ${vg.horaPartida} · ${vg.vehicleMatricula ?? vg.vehicleId}',
                                  style: const TextStyle(
                                    fontSize: 12.5,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          StatusBadge(
                            label: vg.estado.label,
                            color: _stateColor(vg.estado),
                          ),
                        ],
                      ),
                      const SizedBox(height: 10),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Lugares livres: ${vg.lugaresDisponiveis} / ${vg.capacidadeTotal}',
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Row(
                            children: [
                              TextButton.icon(
                                onPressed: () => _openForm(vg),
                                icon: const Icon(Icons.edit_outlined, size: 17),
                                label: const Text('Editar'),
                              ),
                              if (vg.estado != VoyageState.cancelada)
                                TextButton(
                                  onPressed: () => widget.onCancelVoyage(vg),
                                  child: const Text(
                                    'Cancelar',
                                    style: TextStyle(color: AppColors.danger),
                                  ),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
      ],
    );
  }
}
