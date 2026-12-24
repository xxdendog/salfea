<?php
// Приём заявок с форм сайта: проверяет поля и пересылает заявку в Telegram.
// На сервере заявки не хранятся.
//
// Ключ бота в репозиторий не кладём — он открытый. Настройки лежат в файле
// salfea-lead-config.php рядом с папкой httpdocs (не внутри неё):
//
//   <?php
//   return [
//     'token' => 'ключ от @BotFather',
//     'chats' => ['номер чата'],   // можно несколько
//   ];

declare(strict_types=1);

ini_set('display_errors', '0');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

const HOSTS = ['salfea.kg', 'www.salfea.kg'];
const LIMIT_COUNT = 10;   // столько заявок с одного адреса
const LIMIT_TIME = 600;   // за столько секунд

function reply(int $code, string $error = ''): void
{
    http_response_code($code);
    echo json_encode($error === '' ? ['ok' => true] : ['ok' => false, 'error' => $error]);
    exit;
}

// Строка из запроса: без управляющих символов, не длиннее $max знаков.
// Переносы строк оставляем только сообщению — иначе именем можно подделать строки заявки
function field(array $data, string $key, int $max, bool $multiline = false): string
{
    $value = $data[$key] ?? '';
    if (!is_string($value)) {
        return '';
    }
    $junk = $multiline ? '/[^\P{Cc}\n]+/u' : '/\p{Cc}+/u';
    $value = preg_replace($junk, ' ', str_replace("\r\n", "\n", $value));
    if ($value === null) {
        return ''; // не UTF-8
    }
    return trim((string) preg_replace('/^(.{0,' . $max . '}).*$/us', '$1', trim($value)));
}

// Не больше LIMIT_COUNT заявок с адреса за LIMIT_TIME. Сам адрес не храним — только его хэш
function tooMany(string $ip): bool
{
    $file = @fopen(sys_get_temp_dir() . '/salfea-lead-limit.json', 'c+');
    if (!$file) {
        return false;
    }
    flock($file, LOCK_EX);
    $all = json_decode((string) stream_get_contents($file), true);
    $all = is_array($all) ? $all : [];
    $now = time();
    foreach ($all as $key => $times) {
        $all[$key] = array_values(array_filter((array) $times, function ($t) use ($now) {
            return $t > $now - LIMIT_TIME;
        }));
        if (!$all[$key]) {
            unset($all[$key]);
        }
    }
    $key = hash('sha256', 'salfea' . $ip);
    $many = count($all[$key] ?? []) >= LIMIT_COUNT;
    if (!$many) {
        $all[$key][] = $now;
    }
    ftruncate($file, 0);
    rewind($file);
    fwrite($file, (string) json_encode($all));
    flock($file, LOCK_UN);
    fclose($file);
    return $many;
}

// Отправка в один чат. В журнал пишем только код ошибки: без ключа и без данных заявки
function send(string $token, string $chat, string $text): bool
{
    $curl = curl_init('https://api.telegram.org/bot' . $token . '/sendMessage');
    curl_setopt_array($curl, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 10,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_POSTFIELDS => json_encode([
            'chat_id' => $chat,
            'text' => $text,
            'link_preview_options' => ['is_disabled' => true],
        ], JSON_UNESCAPED_UNICODE),
    ]);
    $body = curl_exec($curl);
    $code = (int) curl_getinfo($curl, CURLINFO_HTTP_CODE);
    $errno = curl_errno($curl);

    $answer = is_string($body) ? json_decode($body, true) : null;
    if ($code === 200 && is_array($answer) && !empty($answer['ok'])) {
        return true;
    }
    error_log("salfea lead: telegram http=$code curl=$errno " . (is_array($answer) ? (string) ($answer['description'] ?? '') : ''));
    return false;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    reply(405, 'method');
}

// Принимаем только то, что отправлено со страниц самого сайта
$origin = parse_url((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), PHP_URL_HOST);
if (!in_array($origin, HOSTS, true)) {
    reply(403, 'origin');
}

$data = json_decode((string) file_get_contents('php://input', false, null, 0, 20000), true);
if (!is_array($data)) {
    reply(400, 'format');
}

$name = field($data, 'name', 120);
$phone = field($data, 'phone', 40);
$email = field($data, 'email', 120);
$message = field($data, 'message', 2000, true);
$page = field($data, 'page', 200);

if (
    preg_match('/^.{2,}/us', $name) !== 1
    || strlen((string) preg_replace('/\D/', '', $phone)) < 9
    || preg_match('/^\S+@\S+\.\S+$/u', $email) !== 1
    || ($data['agree'] ?? false) !== true
) {
    reply(422, 'fields');
}

$path = dirname(__DIR__, 2) . '/salfea-lead-config.php';
$config = is_file($path) ? require $path : null;
$token = is_array($config) ? trim((string) ($config['token'] ?? '')) : '';
$chats = is_array($config) ? array_filter(array_map('strval', (array) ($config['chats'] ?? []))) : [];
if ($token === '' || !$chats || !function_exists('curl_init')) {
    error_log('salfea lead: нет настроек бота или расширения curl');
    reply(503, 'config');
}

if (tooMany((string) ($_SERVER['REMOTE_ADDR'] ?? ''))) {
    reply(429, 'limit');
}

$time = (new DateTime('now', new DateTimeZone('Asia/Bishkek')))->format('d.m.Y H:i');
$lines = ['Новая заявка с сайта', '', "Имя: $name", "Телефон: $phone", "Почта: $email"];
if ($message !== '') {
    array_push($lines, '', 'Сообщение:', $message);
}
array_push($lines, '');
if (preg_match('~^/[\w\-./]*$~', $page) === 1) {
    $lines[] = "Страница: $page";
}
$lines[] = "Согласие на обработку данных: дано, $time (Бишкек)";
$text = implode("\n", $lines);

$sent = false;
foreach ($chats as $chat) {
    $sent = send($token, $chat, $text) || $sent;
}

if ($sent) {
    reply(200);
}
reply(502, 'telegram');
