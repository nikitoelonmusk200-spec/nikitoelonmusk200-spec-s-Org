import 'package:flutter/material.dart';
import '../../../core/constants/app_colors.dart';
import '../../../core/widgets/guine_go_brand.dart';
import '../../../data/repositories/guine_go_repository.dart';
import '../../../models/paragem_model.dart';

class LoginPage extends StatefulWidget {
  const LoginPage({
    super.key,
    required this.repository,
    required this.onBack,
    required this.onGoRegister,
    required this.onAuthenticatedParagem,
    required this.onAuthenticatedAdmin,
    required this.onPendingParagem,
  });

  final GuineGoRepository repository;
  final VoidCallback onBack;
  final VoidCallback onGoRegister;
  final void Function(AuthResult result) onAuthenticatedParagem;
  final void Function(AuthResult result) onAuthenticatedAdmin;
  final void Function(ParagemModel paragem) onPendingParagem;

  @override
  State<LoginPage> createState() => _LoginPageState();
}

class _LoginPageState extends State<LoginPage> {
  final _formKey = GlobalKey<FormState>();
  final _identifierController = TextEditingController();
  final _passwordController = TextEditingController();

  bool _isAdminMode = false;
  bool _obscurePassword = true;
  bool _rememberMe = false;
  bool _loading = false;
  String? _error;

  @override
  void dispose() {
    _identifierController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      if (_isAdminMode) {
        final result = await widget.repository.signInAdmin(
          email: _identifierController.text,
          password: _passwordController.text,
        );
        if (mounted) widget.onAuthenticatedAdmin(result);
      } else {
        final result = await widget.repository.signInParagem(
          identifier: _identifierController.text,
          password: _passwordController.text,
        );
        if (mounted) widget.onAuthenticatedParagem(result);
      }
    } on PendingAccountException catch (pending) {
      if (mounted) widget.onPendingParagem(pending.paragem);
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e.toString().replaceFirst('Exception: ', '');
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showRecoveryDialog() {
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(22)),
        title: const Text('Recuperar Palavra-passe'),
        content: const Text(
          'Por motivos de segurança, o restauro de palavra-passe das paragens é confirmado pelo Administrador Master após verificação telefónica.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Entendido'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: Column(
        children: [
          CurvedGreenHeader(
            title: 'Guiné-Go',
            leading: IconButton(
              onPressed: widget.onBack,
              icon: const Icon(Icons.chevron_left_rounded, size: 28),
            ),
            trailing: IconButton(
              onPressed: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text(
                      'Apenas paragens aprovadas pelo Administrador Master podem iniciar sessão.',
                    ),
                  ),
                );
              },
              icon: const Icon(Icons.notifications_none_rounded),
            ),
          ),
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
              child: Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 440),
                  child: Column(
                    children: [
                      const GuineGoHorizontalLogo(),
                      const SizedBox(height: 18),
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(22),
                          child: Form(
                            key: _formKey,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.stretch,
                              children: [
                                // Seletor de perfil permitido (apenas Paragem ou Administrador Master)
                                Container(
                                  padding: const EdgeInsets.all(4),
                                  decoration: BoxDecoration(
                                    color: AppColors.background,
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: Row(
                                    children: [
                                      Expanded(
                                        child: _RoleTab(
                                          label: 'Área da Paragem',
                                          selected: !_isAdminMode,
                                          onTap: () => setState(() {
                                            _isAdminMode = false;
                                            _error = null;
                                          }),
                                        ),
                                      ),
                                      Expanded(
                                        child: _RoleTab(
                                          label: 'Administrador',
                                          selected: _isAdminMode,
                                          onTap: () => setState(() {
                                            _isAdminMode = true;
                                            _error = null;
                                          }),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: 20),
                                Text(
                                  _isAdminMode ? 'Acesso Administrador' : 'Iniciar Sessão',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontSize: 22,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.textPrimary,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  _isAdminMode
                                      ? 'Controlo geral da plataforma Guiné-Go'
                                      : 'Acesse a conta da sua paragem para continuar',
                                  textAlign: TextAlign.center,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: AppColors.textSecondary,
                                  ),
                                ),
                                const SizedBox(height: 18),

                                if (_error != null) ...[
                                  Container(
                                    padding: const EdgeInsets.all(12),
                                    decoration: BoxDecoration(
                                      color: AppColors.danger.withValues(alpha: 0.08),
                                      borderRadius: BorderRadius.circular(14),
                                      border: Border.all(
                                        color: AppColors.danger.withValues(alpha: 0.28),
                                      ),
                                    ),
                                    child: Text(
                                      _error!,
                                      style: const TextStyle(
                                        color: AppColors.danger,
                                        fontSize: 13,
                                      ),
                                    ),
                                  ),
                                  const SizedBox(height: 14),
                                ],

                                TextFormField(
                                  controller: _identifierController,
                                  keyboardType: _isAdminMode
                                      ? TextInputType.emailAddress
                                      : TextInputType.text,
                                  decoration: InputDecoration(
                                    prefixIcon: Icon(
                                      _isAdminMode
                                          ? Icons.mail_outline_rounded
                                          : Icons.phone_outlined,
                                    ),
                                    hintText: _isAdminMode
                                        ? 'Email administrativo'
                                        : 'Número de Telefone ou Email',
                                  ),
                                  validator: (value) {
                                    if (value == null || value.trim().isEmpty) {
                                      return 'Campo obrigatório';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: 14),

                                TextFormField(
                                  controller: _passwordController,
                                  obscureText: _obscurePassword,
                                  decoration: InputDecoration(
                                    prefixIcon: const Icon(Icons.lock_outline_rounded),
                                    hintText: 'Palavra-passe',
                                    suffixIcon: IconButton(
                                      onPressed: () => setState(
                                        () => _obscurePassword = !_obscurePassword,
                                      ),
                                      icon: Icon(
                                        _obscurePassword
                                            ? Icons.visibility_outlined
                                            : Icons.visibility_off_outlined,
                                      ),
                                    ),
                                  ),
                                  validator: (value) {
                                    if (value == null || value.length < 6) {
                                      return 'Mínimo 6 caracteres';
                                    }
                                    return null;
                                  },
                                ),
                                const SizedBox(height: 10),

                                Row(
                                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                  children: [
                                    Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Checkbox(
                                          value: _rememberMe,
                                          activeColor: AppColors.primary,
                                          onChanged: (v) => setState(
                                            () => _rememberMe = v ?? false,
                                          ),
                                        ),
                                        const Text(
                                          'Lembrar-me',
                                          style: TextStyle(fontSize: 12.5),
                                        ),
                                      ],
                                    ),
                                    TextButton(
                                      onPressed: _showRecoveryDialog,
                                      child: const Text(
                                        'Esqueceu a senha?',
                                        style: TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                                const SizedBox(height: 12),

                                ElevatedButton.icon(
                                  onPressed: _loading ? null : _submit,
                                  icon: const Icon(Icons.login_rounded, size: 19),
                                  label: Text(_loading ? 'A verificar...' : 'Entrar'),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(height: 18),
                      if (!_isAdminMode)
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Text(
                              'Não tem conta? ',
                              style: TextStyle(
                                fontSize: 13.5,
                                color: AppColors.textSecondary,
                              ),
                            ),
                            GestureDetector(
                              onTap: widget.onGoRegister,
                              child: const Text(
                                'Registar aqui',
                                style: TextStyle(
                                  fontSize: 13.5,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.primary,
                                ),
                              ),
                            ),
                          ],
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

class _RoleTab extends StatelessWidget {
  const _RoleTab({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: selected ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(11),
        ),
        child: Text(
          label,
          textAlign: TextAlign.center,
          style: TextStyle(
            fontSize: 12.5,
            fontWeight: FontWeight.w700,
            color: selected ? AppColors.primaryDark : AppColors.textSecondary,
          ),
        ),
      ),
    );
  }
}
