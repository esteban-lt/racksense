import 'package:dio/dio.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:rack_monitoring/data/repositories/rack_repository.dart';
import 'package:rack_monitoring/features/racks/view_models/node_control_view_model.dart';

DioException withStatus(int code) {
  final request = RequestOptions(path: '/api/rpc/twoway/node-1');
  return DioException(
    requestOptions: request,
    response: Response(requestOptions: request, statusCode: code),
  );
}

void main() {
  test('explains the errors the node answers with', () {
    expect(
      nodeCommandErrorMessage(const NodeCommandRejected('already in that state')),
      'El rack ya está en ese estado.',
    );
    expect(nodeCommandErrorMessage(const NodeCommandRejected('something else')), 'El nodo rechazó el comando.');
  });

  test('explains an offline or silent node', () {
    expect(nodeCommandErrorMessage(withStatus(409)), 'El nodo está sin conexión.');
    expect(nodeCommandErrorMessage(withStatus(504)), 'El nodo no respondió a tiempo.');
    expect(nodeCommandErrorMessage(Exception()), 'No se pudo enviar el comando.');
  });
}
