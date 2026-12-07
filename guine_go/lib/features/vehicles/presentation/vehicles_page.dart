import 'package:flutter/material.dart';
import '../../../core/constants/app_cities.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/widgets/guine_go_brand.dart';
import '../../../models/vehicle_model.dart';

class VehiclesPage extends StatefulWidget {
  const VehiclesPage({
    super.key,
    required this.paragemId,
    required this.vehicles,
    required this.onSaveVehicle,
    required this.onDeactivateVehicle,
  });

  final String paragemId;
  final List<VehicleModel> vehicles;
  final Future<void> Function(VehicleModel vehicle, bool isNew) onSaveVehicle;
  final Future<void> Function(VehicleModel vehicle) onDeactivateVehicle;

  @override
  State<VehiclesPage> createState() => _VehiclesPageState();
}

class _VehiclesPageState extends State<VehiclesPage> {
  Future<void> _openForm([VehicleModel? existing]) async {
    final formKey = GlobalKey<FormState>();
    final matriculaCtrl = TextEditingController(text: existing?.matricula ?? '');
    final marcaCtrl = TextEditingController(text: existing?.marca ?? '');
    final modeloCtrl = TextEditingController(text: existing?.modelo ?? '');
    final capacidadeCtrl = TextEditingController(
      text: (existing?.capacidade ?? 22).toString(),
    );

    var tipo = existing?.tipo ?? VehicleType.autocarro;
    var estado = existing?.estado ?? VehicleState.ativo;

    await showDialog<void>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setDialogState) => AlertDialog(
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
          title: Text(
            existing == null ? 'Registar Veículo' : 'Editar Veículo',
            style: const TextStyle(fontWeight: FontWeight.w800),
          ),
          content: SingleChildScrollView(
            child: Form(
              key: formKey,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  TextFormField(
                    controller: matriculaCtrl,
                    decoration: const InputDecoration(labelText: 'Matrícula *'),
                    textCapitalization: TextCapitalization.characters,
                    validator: (v) =>
                        v == null || v.trim().length < 4 ? 'Matrícula inválida' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: marcaCtrl,
                    decoration: const InputDecoration(labelText: 'Marca *'),
                    validator: (v) =>
                        v == null || v.trim().length < 2 ? 'Indique a marca' : null,
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: modeloCtrl,
                    decoration: const InputDecoration(labelText: 'Modelo *'),
                    validator: (v) =>
                        v == null || v.trim().isEmpty ? 'Indique o modelo' : null,
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<VehicleType>(
                    value: tipo,
                    decoration: const InputDecoration(labelText: 'Tipo de veículo *'),
                    items: VehicleType.values
                        .map((t) => DropdownMenuItem(value: t, child: Text(t.label)))
                        .toList(),
                    onChanged: (v) => setDialogState(() => tipo = v ?? tipo),
                  ),
                  const SizedBox(height: 12),
                  TextFormField(
                    controller: capacidadeCtrl,
                    keyboardType: TextInputType.number,
                    decoration: const InputDecoration(labelText: 'Capacidade (lugares) *'),
                    validator: (v) {
                      final n = int.tryParse(v ?? '');
                      if (n == null || n < 1 || n > 120) {
                        return 'Entre 1 e 120 lugares';
                      }
                      return null;
                    },
                  ),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<VehicleState>(
                    value: estado,
                    decoration: const InputDecoration(labelText: 'Estado *'),
                    items: VehicleState.values
                        .map((s) => DropdownMenuItem(value: s, child: Text(s.label)))
                        .toList(),
                    onChanged: (v) => setDialogState(() => estado = v ?? estado),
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
                final model = VehicleModel(
                  id: existing?.id ?? 'VH-${DateTime.now().millisecondsSinceEpoch}',
                  paragemId: widget.paragemId,
                  matricula: matriculaCtrl.text.trim().toUpperCase(),
                  marca: marcaCtrl.text.trim(),
                  modelo: modeloCtrl.text.trim(),
                  tipo: tipo,
                  capacidade: int.parse(capacidadeCtrl.text.trim()),
                  estado: estado,
                );
                await widget.onSaveVehicle(model, existing == null);
                if (ctx.mounted) Navigator.of(ctx).pop();
              },
              child: const Text('Guardar'),
            ),
          ],
        ),
      ),
    );
  }

  Color _stateColor(VehicleState state) {
    return switch (state) {
      VehicleState.ativo => AppColors.success,
      VehicleState.manutencao => AppColors.warning,
      VehicleState.inativo => AppColors.textSecondary,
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
                'Frota da Paragem',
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
                label: const Text('Novo Veículo'),
              ),
            ],
          ),
        ),
        if (widget.vehicles.isEmpty)
          const Padding(
            padding: EdgeInsets.all(24),
            child: Card(
              child: Padding(
                padding: EdgeInsets.all(24),
                child: Text(
                  'Nenhum veículo registado ainda nesta paragem.',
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
            itemCount: widget.vehicles.length,
            separatorBuilder: (_, _) => const SizedBox(height: 10),
            itemBuilder: (context, index) {
              final v = widget.vehicles[index];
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
                            decoration: const BoxDecoration(
                              color: AppColors.surfaceTint,
                              shape: BoxShape.circle,
                            ),
                            child: const Icon(
                              Icons.directions_bus_rounded,
                              color: AppColors.primaryDark,
                            ),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  v.matricula,
                                  style: const TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                Text(
                                  '${v.marca} ${v.modelo} · ${v.tipo.label}',
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          StatusBadge(
                            label: v.estado.label,
                            color: _stateColor(v.estado),
                          ),
                        ],
                      ),
                      const SizedBox(height: 12),
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            'Capacidade: ${v.capacidade} lugares',
                            style: const TextStyle(
                              fontSize: 13,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                          Row(
                            children: [
                              TextButton.icon(
                                onPressed: () => _openForm(v),
                                icon: const Icon(Icons.edit_outlined, size: 17),
                                label: const Text('Editar'),
                              ),
                              if (v.estado != VehicleState.inativo)
                                TextButton.icon(
                                  onPressed: () => widget.onDeactivateVehicle(v),
                                  icon: const Icon(
                                    Icons.block_outlined,
                                    size: 17,
                                    color: AppColors.danger,
                                  ),
                                  label: const Text(
                                    'Desativar',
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
