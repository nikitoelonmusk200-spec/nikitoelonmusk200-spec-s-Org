import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/widgets/guine_go_brand.dart';
import '../../../models/paragem_model.dart';

/// D. Página de registo pendente:
/// Mostra claramente que o pedido foi recebido e aguarda aprovação do Administrador Master.
class PendingRegistrationPage extends StatelessWidget {
  const PendingRegistrationPage({
    super.key,
    required this.paragem,
    required this.onBackToHome,
    required this.onGoLogin,
  });

  final ParagemModel paragem;
  final VoidCallback onBackToHome;
  final VoidCallback onGoLogin;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: Column(
        children: [
          CurvedGreenHeader(
            title: 'Guiné-Go',
            leading: IconButton(
              onPressed: onBackToHome,
              icon: const Icon(Icons.chevron_left_rounded, size: 28),
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(20),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 460),
                  child: Column(
                    children: [
                      const GuineGoHorizontalLogo(),
                      const SizedBox(height: 18),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(24),
                          child: Column(
                            children: [
                              Container(
                                width: 68,
                                height: 68,
                                decoration: BoxDecoration(
                                  color: AppColors.warning.withValues(alpha: 0.14),
                                  shape: BoxShape.circle,
                                ),
                                child: const Icon(
                                  Icons.schedule_rounded,
                                  color: AppColors.warning,
                                  size: 36,
                                ),
                              ),
                              const SizedBox(height: 14),
                              const StatusBadge(
                                label: 'ESTADO: PENDING',
                                color: AppColors.warning,
                              ),
                              const SizedBox(height: 12),
                              const Text(
                                'Registo Pendente de Aprovação',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 22,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.primaryDark,
                                ),
                              ),
                              const SizedBox(height: 10),
                              const Text(
                                'O seu pedido de registo foi recebido com sucesso. O acesso à plataforma só será ativado após contacto telefónico e aprovação do Administrador Master.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 14,
                                  color: AppColors.textSecondary,
                                  height: 1.45,
                                ),
                              ),
                              const SizedBox(height: 18),
                              Container(
                                width: double.infinity,
                                padding: const EdgeInsets.all(14),
                                decoration: BoxDecoration(
                                  color: AppColors.inputFill,
                                  borderRadius: BorderRadius.circular(16),
                                  border: Border.all(color: AppColors.border),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    _InfoLine(label: 'Paragem', value: paragem.nome),
                                    _InfoLine(label: 'Rota', value: paragem.rota),
                                    _InfoLine(
                                      label: 'Responsável',
                                      value: paragem.responsavelNome,
                                    ),
                                    _InfoLine(label: 'Telefone', value: paragem.telefone),
                                  ],
                                ),
                              ),
                              const SizedBox(height: 22),
                              ElevatedButton(
                                onPressed: onGoLogin,
                                child: const Text('Ir para Iniciar Sessão'),
                              ),
                              const SizedBox(height: 10),
                              OutlinedButton(
                                onPressed: onBackToHome,
                                child: const Text('Voltar à Página Inicial'),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _InfoLine extends StatelessWidget {
  const _InfoLine({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 3),
      child: Row(
        children: [
          Text(
            '$label: ',
            style: const TextStyle(
              fontSize: 12.5,
              color: AppColors.textSecondary,
              fontWeight: FontWeight.w600,
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                fontSize: 13,
                color: AppColors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
