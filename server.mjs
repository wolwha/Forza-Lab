import dgram from 'dgram';
import { WebSocketServer } from 'ws';

const UDP_PORT = 5300; // 포르자 인게임 설정 포트
const WS_PORT = 8080;  // Next.js로 쏠 웹소켓 포트

const server = dgram.createSocket('udp4');
const wss = new WebSocketServer({ port: WS_PORT });

// 현재 백엔드 세션의 튜닝 목적/카테고리 상태 (기본값: 'auto')
let currentTuningPurpose = 'auto';

console.log(`🚀 Forza Local Telemetry Bridge running on UDP :${UDP_PORT} -> WS :${WS_PORT}`);

// 클라이언트 연결 및 양방향 메시지(외부 또는 다른 클라이언트의 모드 변경 등) 처리
wss.on('connection', (ws) => {
  // 신규 접속 클라이언트에게 현재 웹소켓 카테고리 즉시 전송
  ws.send(JSON.stringify({
    type: 'SESSION_CONFIG',
    tuningPurpose: currentTuningPurpose,
    category: currentTuningPurpose,
  }));

  ws.on('message', (message) => {
    try {
      const data = JSON.parse(message.toString());
      const newPurpose = data.tuningPurpose || data.category;
      if (data.type === 'SET_PURPOSE' && newPurpose) {
        currentTuningPurpose = newPurpose;
        console.log(`🎯 Tuning purpose changed to: ${currentTuningPurpose}`);

        // 모든 클라이언트에 변경된 카테고리 브로드캐스트
        const configMsg = JSON.stringify({
          type: 'SESSION_CONFIG',
          tuningPurpose: currentTuningPurpose,
          category: currentTuningPurpose,
        });

        wss.clients.forEach((client) => {
          if (client.readyState === client.OPEN) {
            client.send(configMsg);
          }
        });
      }
    } catch (err) {
      console.error('웹소켓 메시지 처리 오류:', err);
    }
  });
});

server.on('message', (msg) => {
  // 포르자 텔레메트리 바이트 페이로드 파싱 (표준 바이트 오프셋 기준 예시)
  try {
    const packet = {
      isRaceOn: msg.readInt32LE(0) === 1,
      timestamp: Date.now(),
      speed: msg.readFloatLE(24),          // 속도
      power: msg.readFloatLE(28),          // 파워
      torque: msg.readFloatLE(32),         // 토크
      lateralG: msg.length >= 40 ? msg.readFloatLE(36) : 0,      // 횡가속도 (G)
      longitudinalG: msg.length >= 44 ? msg.readFloatLE(40) : 0, // 종가속도 (G)
      rpm: msg.readFloatLE(232),         // 현재 RPM
      maxRpm: msg.readFloatLE(236),      // 최대 RPM
      gear: msg.readInt32LE(324),          // 기어
      boost: msg.readFloatLE(240),         // 부스트
      accel: msg.readUInt8(328),           // 악셀 (0~255)
      brake: msg.readUInt8(329),           // 브레이크
      steer: msg.readInt8(332),            // 조향 (-127 ~ 127)
      wheels: [
        { corner: 'FL', load: msg.readFloatLE(256), temp: msg.readFloatLE(272) },
        { corner: 'FR', load: msg.readFloatLE(260), temp: msg.readFloatLE(276) },
        { corner: 'RL', load: msg.readFloatLE(264), temp: msg.readFloatLE(280) },
        { corner: 'RR', load: msg.readFloatLE(268), temp: msg.readFloatLE(284) },
      ],
      tuningPurpose: currentTuningPurpose, // 실시간 튜닝 목적 포함
      category: currentTuningPurpose,      // 실시간 카테고리 포함
    };

    // 연결된 모든 Next.js 브라우저 클라이언트에 실시간 브로드캐스트
    wss.clients.forEach((client) => {
      if (client.readyState === client.OPEN) {
        client.send(JSON.stringify(packet));
      }
    });
  } catch {
    // 패킷 크기나 구조가 맞지 않을 때의 에러 방지
  }
});

server.bind(UDP_PORT);
