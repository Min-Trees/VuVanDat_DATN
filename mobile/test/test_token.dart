import 'dart:convert';

/// JWT test co exp nam 2100 de _isTokenExpired khong xoa session.
/// Khong phai token that - chi dung trong unit test voi MockClient.
final String testJwt = [
  base64Url.encode(utf8.encode('{"alg":"none","typ":"JWT"}')),
  base64Url.encode(utf8.encode('{"exp":4102444800,"tenant_id":"a4ceaf50-97d3-48b6-9da9-5b1f1a4581b0"}')),
  'signature',
].join('.');
