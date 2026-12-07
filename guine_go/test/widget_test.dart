import 'package:flutter_test/flutter_test.dart';
import 'package:guine_go/app/app.dart';

void main() {
  testWidgets('Exibe a página inicial Guiné-Go com os botões principais', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const GuineGoApp());

    expect(find.text('Guiné-Go'), findsOneWidget);
    expect(find.text('Entrar'), findsOneWidget);
    expect(find.text('Registar Paragem'), findsOneWidget);
  });
}
