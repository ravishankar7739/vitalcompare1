import com.sun.net.httpserver.Headers;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.URLDecoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.Duration;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.Executors;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * VitalCompare Backend Server (Zero-Dependency Java 25 HTTP + REST API)
 *
 * Endpoints:
 *   GET    /api/health
 *   GET    /api/pincode/{pin}
 *   GET    /api/packages
 *   GET    /api/platforms?city=...&packageId=...
 *   GET    /api/bookings
 *   POST   /api/bookings
 *   DELETE /api/bookings/{id}
 *   POST   /api/recommend
 *   POST   /api/rx-analyze
 */
public class VitalCompareServer {

    private static final int DEFAULT_PORT = 8000;
    private static final Object BOOKING_LOCK = new Object();
    private static final Random RANDOM = new Random();
    private static final Map<String, String> PINCODE_CACHE = new ConcurrentHashMap<>();
    private static final HttpClient HTTP_CLIENT = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(8))
            .build();

    private static Path webRoot;
    private static Path bookingsFile;

    record PackageInfo(String id, String name, String category, int parameters, int mrp, int basePrice, String fastingText) {}
    record PlatformInfo(String id, String name, double priceMultiplier, int reportHours, double rating, List<String> cities, boolean panIndia) {}

    private static final List<PackageInfo> PACKAGES = List.of(
            new PackageInfo("basic-full-body", "Essential Full Body Checkup", "full-body", 68, 1799, 799, "10-12 hrs Fasting"),
            new PackageInfo("comprehensive-full-body", "Comprehensive Full Body + Vitamins", "full-body", 92, 3699, 1599, "10-12 hrs Fasting"),
            new PackageInfo("diabetes-advance", "Complete Diabetes Care Panel", "diabetes", 42, 1599, 699, "8-10 hrs Fasting"),
            new PackageInfo("heart-cardiac", "Cardiac Risk & Lipid Advanced", "heart", 38, 2499, 1199, "10-12 hrs Fasting"),
            new PackageInfo("thyroid-hormone", "Thyroid Total & Energy Panel", "thyroid", 16, 1199, 499, "No Fasting Needed"),
            new PackageInfo("vitamin-immunity", "Vitamin D, B12 & Immunity Shield", "vitamins", 28, 1999, 899, "No Fasting Needed"),
            new PackageInfo("womens-wellness", "Women's Wellness & PCOS Panel", "women", 76, 3299, 1499, "8-10 hrs Fasting"),
            new PackageInfo("senior-citizen", "Senior Citizen Comprehensive Care", "senior", 98, 4499, 1999, "10-12 hrs Fasting"),
            new PackageInfo("fever-panel", "Fever & Seasonal Infection Panel", "vitamins", 34, 1499, 649, "No Fasting Needed")
    );

    private static final List<String> PRESET_CITIES = List.of(
            "Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata", "Jaipur"
    );

    private static final List<PlatformInfo> PLATFORMS = List.of(
            new PlatformInfo("tata1mg", "Tata 1mg Labs", 0.95, 14, 4.7,
                    List.of("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata", "Jaipur"), true),
            new PlatformInfo("lalpath", "Dr. Lal PathLabs", 1.12, 12, 4.6,
                    List.of("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Kolkata", "Jaipur"), true),
            new PlatformInfo("apollo", "Apollo Diagnostics", 1.08, 16, 4.6,
                    List.of("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata"), false),
            new PlatformInfo("thyrocare", "Thyrocare", 0.84, 24, 4.4,
                    List.of("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata", "Jaipur"), true),
            new PlatformInfo("pharmeasy", "PharmEasy Labs", 0.90, 18, 4.5,
                    List.of("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Chennai", "Kolkata"), true),
            new PlatformInfo("redcliffe", "Redcliffe Labs", 0.88, 10, 4.6,
                    List.of("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Jaipur"), true),
            new PlatformInfo("healthians", "Healthians", 0.86, 12, 4.5,
                    List.of("Delhi NCR", "Mumbai", "Bengaluru", "Hyderabad", "Pune", "Jaipur"), false),
            new PlatformInfo("metropolis", "Metropolis Healthcare", 1.15, 15, 4.7,
                    List.of("Mumbai", "Delhi NCR", "Bengaluru", "Pune", "Chennai", "Kolkata"), false)
    );

    public static void main(String[] args) throws IOException {
        int port = DEFAULT_PORT;
        Path root = Paths.get("").toAbsolutePath().normalize();

        for (int i = 0; i < args.length; i++) {
            if ("--port".equals(args[i]) && i + 1 < args.length) {
                port = Integer.parseInt(args[++i]);
            } else if ("--root".equals(args[i]) && i + 1 < args.length) {
                root = Paths.get(args[++i]).toAbsolutePath().normalize();
            }
        }

        // If started inside backend/ directory, move one level up to serve index.html
        if (!Files.exists(root.resolve("index.html")) && Files.exists(root.getParent().resolve("index.html"))) {
            root = root.getParent();
        }

        webRoot = root;
        bookingsFile = webRoot.resolve("backend").resolve("data").resolve("bookings.json");
        Files.createDirectories(bookingsFile.getParent());
        if (!Files.exists(bookingsFile)) {
            Files.writeString(bookingsFile, "[]", StandardCharsets.UTF_8);
        }

        HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", port), 0);
        server.createContext("/api/", VitalCompareServer::handleApi);
        server.createContext("/", VitalCompareServer::handleStatic);
        server.setExecutor(Executors.newVirtualThreadPerTaskExecutor());
        server.start();

        System.out.println("VitalCompare Backend running at http://127.0.0.1:" + port + "/");
        System.out.println("Serving web root: " + webRoot);
        System.out.println("Bookings DB file: " + bookingsFile);
    }

    private static void handleApi(HttpExchange ex) throws IOException {
        addCorsHeaders(ex.getResponseHeaders());
        if ("OPTIONS".equalsIgnoreCase(ex.getRequestMethod())) {
            ex.sendResponseHeaders(204, -1);
            return;
        }

        String path = ex.getRequestURI().getPath();
        String method = ex.getRequestMethod().toUpperCase(Locale.ROOT);

        try {
            if ("GET".equals(method) && "/api/health".equals(path)) {
                handleHealth(ex);
            } else if ("GET".equals(method) && path.startsWith("/api/pincode/")) {
                String pin = path.substring("/api/pincode/".length()).trim();
                handlePincode(ex, pin);
            } else if ("GET".equals(method) && "/api/packages".equals(path)) {
                handleGetPackages(ex);
            } else if ("GET".equals(method) && "/api/platforms".equals(path)) {
                handleGetPlatforms(ex);
            } else if ("GET".equals(method) && "/api/bookings".equals(path)) {
                handleGetBookings(ex);
            } else if ("POST".equals(method) && "/api/bookings".equals(path)) {
                handleCreateBooking(ex);
            } else if ("DELETE".equals(method) && path.startsWith("/api/bookings/")) {
                String id = path.substring("/api/bookings/".length()).trim();
                handleDeleteBooking(ex, id);
            } else if ("POST".equals(method) && "/api/recommend".equals(path)) {
                handleRecommend(ex);
            } else if ("POST".equals(method) && "/api/rx-analyze".equals(path)) {
                handleRxAnalyze(ex);
            } else {
                sendJson(ex, 404, "{\"error\":\"Endpoint not found\"}");
            }
        } catch (Exception e) {
            sendJson(ex, 500, "{\"error\":" + jsonString("Internal server error: " + e.getMessage()) + "}");
        }
    }

    private static void handleHealth(HttpExchange ex) throws IOException {
        List<Map<String, String>> bookings = readBookings();
        String json = "{"
                + "\"status\":\"ok\","
                + "\"server\":\"VitalCompare Java 25 Backend\","
                + "\"timestamp\":" + jsonString(Instant.now().toString()) + ","
                + "\"bookingsCount\":" + bookings.size()
                + "}";
        sendJson(ex, 200, json);
    }

    private static void handlePincode(HttpExchange ex, String pin) throws IOException {
        if (!pin.matches("\\d{6}")) {
            sendJson(ex, 400, "{\"status\":\"Error\",\"message\":\"Please provide a valid 6-digit Indian pincode.\"}");
            return;
        }

        String cached = PINCODE_CACHE.get(pin);
        if (cached != null) {
            sendJson(ex, 200, cached.replace("\"cached\":false", "\"cached\":true"));
            return;
        }

        String resultJson = tryIndiaPostApi(pin);
        if (resultJson == null) {
            resultJson = tryZippopotamApi(pin);
        }

        if (resultJson != null) {
            if ("NOT_FOUND".equals(resultJson)) {
                sendJson(ex, 404, "{\"status\":\"NotFound\",\"pin\":" + jsonString(pin) + ",\"message\":\"No post office found for pincode " + pin + ". Please check the 6 digits.\"}");
                return;
            }
            PINCODE_CACHE.put(pin, resultJson);
            sendJson(ex, 200, resultJson);
            return;
        }

        // Graceful 3-digit prefix fallback if both external APIs are unreachable
        String fallbackCity = fallbackCityByPrefix(pin);
        if (fallbackCity != null) {
            String fallbackJson = "{"
                    + "\"status\":\"Success\","
                    + "\"pin\":" + jsonString(pin) + ","
                    + "\"district\":" + jsonString(fallbackCity) + ","
                    + "\"state\":\"India\","
                    + "\"division\":" + jsonString(fallbackCity) + ","
                    + "\"mappedCity\":" + jsonString(fallbackCity) + ","
                    + "\"postOffices\":" + toJsonStringArray(List.of(fallbackCity)) + ","
                    + "\"source\":\"Java Backend (3-Digit Prefix Fallback)\","
                    + "\"cached\":false"
                    + "}";
            sendJson(ex, 200, fallbackJson);
        } else {
            sendJson(ex, 502, "{\"status\":\"Error\",\"message\":\"Unable to verify pincode " + pin + " right now. Please check your internet connection.\"}");
        }
    }

    private static String tryIndiaPostApi(String pin) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.postalpincode.in/pincode/" + pin))
                    .header("User-Agent", "Mozilla/5.0 VitalCompare/1.0")
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(6))
                    .GET()
                    .build();

            HttpResponse<String> resp = HTTP_CLIENT.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                return null;
            }

            String body = resp.body();
            String apiStatus = extractFirstJsonString(body, "Status");
            if (!"Success".equalsIgnoreCase(apiStatus)) {
                return null; // Let backup Zippopotam API verify before treating as not found
            }

            String district = extractFirstJsonString(body, "District");
            String stateName = extractFirstJsonString(body, "State");
            String division = extractFirstJsonString(body, "Division");
            List<String> postOffices = extractAllPostOfficeNames(body, 3);
            String mappedCity = mapLocationToCity(district, stateName, division);

            return "{"
                    + "\"status\":\"Success\","
                    + "\"pin\":" + jsonString(pin) + ","
                    + "\"district\":" + jsonString(district) + ","
                    + "\"state\":" + jsonString(stateName) + ","
                    + "\"division\":" + jsonString(division) + ","
                    + "\"mappedCity\":" + jsonString(mappedCity) + ","
                    + "\"postOffices\":" + toJsonStringArray(postOffices) + ","
                    + "\"source\":\"Java Backend -> India Post API\","
                    + "\"cached\":false"
                    + "}";
        } catch (Exception e) {
            System.err.println("India Post API lookup failed for " + pin + ": " + e);
            return null;
        }
    }

    private static String tryZippopotamApi(String pin) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create("https://api.zippopotam.us/in/" + pin))
                    .header("User-Agent", "Mozilla/5.0 VitalCompare/1.0")
                    .header("Accept", "application/json")
                    .timeout(Duration.ofSeconds(5))
                    .GET()
                    .build();

            HttpResponse<String> resp = HTTP_CLIENT.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 404) {
                return "NOT_FOUND";
            }
            if (resp.statusCode() != 200) {
                return null;
            }

            String body = resp.body();
            String placeName = extractFirstJsonString(body, "place name");
            String stateName = extractFirstJsonString(body, "state");
            if (placeName.isEmpty()) {
                return "NOT_FOUND";
            }

            String cleanedPlace = placeName.replaceAll("(?i)\\s+(H\\s*O|S\\s*O|B\\s*O|G\\s*P\\s*O)$", "").trim();
            String mappedCity = mapLocationToCity(cleanedPlace, stateName, placeName);

            return "{"
                    + "\"status\":\"Success\","
                    + "\"pin\":" + jsonString(pin) + ","
                    + "\"district\":" + jsonString(cleanedPlace) + ","
                    + "\"state\":" + jsonString(stateName) + ","
                    + "\"division\":" + jsonString(cleanedPlace) + ","
                    + "\"mappedCity\":" + jsonString(mappedCity) + ","
                    + "\"postOffices\":" + toJsonStringArray(List.of(placeName)) + ","
                    + "\"source\":\"Java Backend -> Zippopotam Backup API\","
                    + "\"cached\":false"
                    + "}";
        } catch (Exception e) {
            System.err.println("Zippopotam backup lookup failed for " + pin + ": " + e);
            return null;
        }
    }

    private static void handleGetPackages(HttpExchange ex) throws IOException {
        Map<String, String> q = parseQuery(ex.getRequestURI().getRawQuery());
        String city = q.getOrDefault("city", "Delhi NCR");
        String category = q.getOrDefault("category", "all");

        StringBuilder sb = new StringBuilder("[");
        boolean first = true;
        for (PackageInfo pkg : PACKAGES) {
            if (!"all".equals(category) && !pkg.category().equalsIgnoreCase(category)) {
                continue;
            }
            int bestPrice = computeBestPrice(pkg, city);
            if (!first) sb.append(",");
            first = false;
            sb.append("{")
              .append("\"id\":").append(jsonString(pkg.id())).append(",")
              .append("\"name\":").append(jsonString(pkg.name())).append(",")
              .append("\"category\":").append(jsonString(pkg.category())).append(",")
              .append("\"parameters\":").append(pkg.parameters()).append(",")
              .append("\"mrp\":").append(pkg.mrp()).append(",")
              .append("\"basePrice\":").append(pkg.basePrice()).append(",")
              .append("\"bestPriceInCity\":").append(bestPrice).append(",")
              .append("\"fastingText\":").append(jsonString(pkg.fastingText()))
              .append("}");
        }
        sb.append("]");
        sendJson(ex, 200, sb.toString());
    }

    private static void handleGetPlatforms(HttpExchange ex) throws IOException {
        Map<String, String> q = parseQuery(ex.getRequestURI().getRawQuery());
        String city = q.getOrDefault("city", "Delhi NCR");
        String pkgId = q.getOrDefault("packageId", "basic-full-body");
        PackageInfo pkg = findPackage(pkgId);

        StringBuilder sb = new StringBuilder("{\"city\":").append(jsonString(city))
                .append(",\"packageId\":").append(jsonString(pkg.id()))
                .append(",\"platforms\":[");

        for (int i = 0; i < PLATFORMS.size(); i++) {
            PlatformInfo p = PLATFORMS.get(i);
            boolean available = isPlatformAvailable(p, city);
            int offerPrice = computeOfferPrice(pkg, p, city);
            int mrp = computeMrp(pkg, p, offerPrice);
            int discount = (int) Math.round(((mrp - offerPrice) * 100.0) / mrp);
            int paramCount = pkg.parameters() + ("thyrocare".equals(p.id()) ? 4 : "tata1mg".equals(p.id()) ? 2 : 0);

            if (i > 0) sb.append(",");
            sb.append("{")
              .append("\"id\":").append(jsonString(p.id())).append(",")
              .append("\"name\":").append(jsonString(p.name())).append(",")
              .append("\"available\":").append(available).append(",")
              .append("\"offerPrice\":").append(offerPrice).append(",")
              .append("\"mrp\":").append(mrp).append(",")
              .append("\"discountPct\":").append(discount).append(",")
              .append("\"paramCount\":").append(paramCount).append(",")
              .append("\"reportHours\":").append(p.reportHours()).append(",")
              .append("\"rating\":").append(p.rating())
              .append("}");
        }
        sb.append("]}");
        sendJson(ex, 200, sb.toString());
    }

    private static void handleGetBookings(HttpExchange ex) throws IOException {
        List<Map<String, String>> bookings = readBookings();
        sendJson(ex, 200, serializeBookings(bookings));
    }

    private static void handleCreateBooking(HttpExchange ex) throws IOException {
        String body = readBody(ex.getRequestBody());
        Map<String, String> input = parseFlatJsonObject(body);

        String patientName = input.getOrDefault("patientName", "").trim();
        String age = input.getOrDefault("age", "").trim();
        String packageId = input.getOrDefault("packageId", "").trim();
        String platformId = input.getOrDefault("platformId", "").trim();
        String city = input.getOrDefault("city", "Delhi NCR").trim();
        String date = input.getOrDefault("date", "").trim();
        String slot = input.getOrDefault("slot", "").trim();
        String address = input.getOrDefault("address", "").trim();

        if (patientName.isEmpty() || date.isEmpty() || address.isEmpty()) {
            sendJson(ex, 400, "{\"error\":\"patientName, date, and address are required.\"}");
            return;
        }

        PackageInfo pkg = findPackage(packageId);
        PlatformInfo platform = findPlatform(platformId);
        int authoritativePrice = computeOfferPrice(pkg, platform, city);

        Map<String, String> booking = new LinkedHashMap<>();
        booking.put("id", "VC-" + (100000 + RANDOM.nextInt(900000)));
        booking.put("packageId", pkg.id());
        booking.put("packageName", pkg.name());
        booking.put("platformId", platform.id());
        booking.put("platformName", platform.name());
        booking.put("city", city);
        booking.put("price", String.valueOf(authoritativePrice));
        booking.put("patientName", patientName);
        booking.put("age", age.isEmpty() ? "24" : age);
        booking.put("date", date);
        booking.put("slot", slot.isEmpty() ? "06:30 AM - 07:30 AM" : slot);
        booking.put("address", address);
        booking.put("createdAt", LocalDateTime.now().format(DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a")));

        synchronized (BOOKING_LOCK) {
            List<Map<String, String>> bookings = readBookings();
            bookings.add(0, booking);
            Files.writeString(bookingsFile, serializeBookings(bookings), StandardCharsets.UTF_8);
        }

        sendJson(ex, 201, serializeBookingObject(booking));
    }

    private static void handleDeleteBooking(HttpExchange ex, String id) throws IOException {
        boolean removed;
        synchronized (BOOKING_LOCK) {
            List<Map<String, String>> bookings = readBookings();
            removed = bookings.removeIf(b -> id.equals(b.get("id")));
            if (removed) {
                Files.writeString(bookingsFile, serializeBookings(bookings), StandardCharsets.UTF_8);
            }
        }
        if (!removed) {
            sendJson(ex, 404, "{\"error\":\"Booking not found\"}");
            return;
        }
        sendJson(ex, 200, "{\"deleted\":true,\"id\":" + jsonString(id) + "}");
    }

    private static void handleRecommend(HttpExchange ex) throws IOException {
        Map<String, String> input = parseFlatJsonObject(readBody(ex.getRequestBody()));
        String age = input.getOrDefault("age", "young");
        String symptom = input.getOrDefault("symptom", "routine");
        String budget = input.getOrDefault("budget", "mid");
        String city = input.getOrDefault("city", "Delhi NCR");

        String pkgId = "basic-full-body";
        String reason = "Balanced preventive baseline screening covering blood count, liver, kidney, sugar, and thyroid.";

        if ("senior".equals(age)) {
            pkgId = "senior-citizen";
            reason = "Designed for 60+ adults with bone, heart, kidney, diabetes, and geriatric wellness markers.";
        } else if ("sugar".equals(symptom)) {
            pkgId = "diabetes-advance";
            reason = "Focuses on HbA1c, fasting glucose, and kidney microalbumin to detect or monitor diabetes early.";
        } else if ("heart".equals(symptom)) {
            pkgId = "heart-cardiac";
            reason = "Evaluates advanced lipid ratios, hs-CRP inflammation, and homocysteine for cardiac risk.";
        } else if ("weight".equals(symptom)) {
            pkgId = "thyroid-hormone";
            reason = "Covers Free T3, Free T4, TSH, and Anti-TPO to rule out thyroid imbalances.";
        } else if ("fatigue".equals(symptom)) {
            pkgId = "low".equals(budget) ? "vitamin-immunity" : "comprehensive-full-body";
            reason = "Fatigue and hair fall are commonly linked to Vitamin D, B12, iron, or thyroid deficiencies.";
        } else if ("high".equals(budget) || "mid".equals(age)) {
            pkgId = "comprehensive-full-body";
            reason = "Adds Vitamin D, B12, Iron, and HbA1c on top of standard organ function panels.";
        }

        PackageInfo pkg = findPackage(pkgId);
        int bestPrice = computeBestPrice(pkg, city);

        String json = "{"
                + "\"packageId\":" + jsonString(pkg.id()) + ","
                + "\"packageName\":" + jsonString(pkg.name()) + ","
                + "\"parameters\":" + pkg.parameters() + ","
                + "\"bestPrice\":" + bestPrice + ","
                + "\"fastingText\":" + jsonString(pkg.fastingText()) + ","
                + "\"reason\":" + jsonString(reason)
                + "}";
        sendJson(ex, 200, json);
    }

    private static void handleRxAnalyze(HttpExchange ex) throws IOException {
        Map<String, String> input = parseFlatJsonObject(readBody(ex.getRequestBody()));
        String fileName = input.getOrDefault("fileName", "prescription.jpg").toLowerCase(Locale.ROOT);

        String recommendedId = "comprehensive-full-body";
        List<String> extracted = List.of("CBC", "TSH", "Lipid Profile", "HbA1c", "Vitamin D");
        if (fileName.contains("sugar") || fileName.contains("diab")) {
            recommendedId = "diabetes-advance";
            extracted = List.of("Fasting Glucose", "HbA1c", "Microalbumin", "Creatinine");
        } else if (fileName.contains("thyroid")) {
            recommendedId = "thyroid-hormone";
            extracted = List.of("Free T3", "Free T4", "Ultra-Sensitive TSH", "Anti-TPO");
        }

        PackageInfo pkg = findPackage(recommendedId);
        String json = "{"
                + "\"extractedTests\":" + toJsonStringArray(extracted) + ","
                + "\"recommendedPackageId\":" + jsonString(pkg.id()) + ","
                + "\"recommendedPackageName\":" + jsonString(pkg.name()) + ","
                + "\"engine\":\"Java Backend OCR Simulator\""
                + "}";
        sendJson(ex, 200, json);
    }

    // Static file handler
    private static void handleStatic(HttpExchange ex) throws IOException {
        String rawPath = ex.getRequestURI().getPath();
        if ("/".equals(rawPath)) rawPath = "/index.html";

        Path target = webRoot.resolve(rawPath.substring(1)).normalize();
        if (!target.startsWith(webRoot) || !Files.exists(target) || Files.isDirectory(target)) {
            byte[] notFound = "404 Not Found".getBytes(StandardCharsets.UTF_8);
            ex.sendResponseHeaders(404, notFound.length);
            try (OutputStream os = ex.getResponseBody()) {
                os.write(notFound);
            }
            return;
        }

        byte[] content = Files.readAllBytes(target);
        ex.getResponseHeaders().set("Content-Type", guessContentType(target.getFileName().toString()));
        ex.getResponseHeaders().set("Cache-Control", "no-store");
        ex.sendResponseHeaders(200, content.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(content);
        }
    }

    // Domain Calculations (mirrors frontend pricing model)
    private static boolean isPlatformAvailable(PlatformInfo platform, String city) {
        if (PRESET_CITIES.contains(city)) {
            return platform.cities().contains(city);
        }
        return platform.panIndia();
    }

    private static int computeOfferPrice(PackageInfo pkg, PlatformInfo platform, String city) {
        int cityOffset = (city.length() % 4) * 20;
        int rawOffer = (int) (Math.round((pkg.basePrice() * platform.priceMultiplier() + cityOffset) / 10.0) * 10);
        return Math.max(299, rawOffer);
    }

    private static int computeMrp(PackageInfo pkg, PlatformInfo platform, int offerPrice) {
        int calc = (int) (Math.round((pkg.mrp() * (0.95 + (platform.priceMultiplier() - 0.9) * 0.4)) / 10.0) * 10);
        return Math.max(offerPrice + 250, calc);
    }

    private static int computeBestPrice(PackageInfo pkg, String city) {
        return PLATFORMS.stream()
                .filter(p -> isPlatformAvailable(p, city))
                .mapToInt(p -> computeOfferPrice(pkg, p, city))
                .min()
                .orElse(pkg.basePrice());
    }

    private static PackageInfo findPackage(String id) {
        return PACKAGES.stream().filter(p -> p.id().equals(id)).findFirst().orElse(PACKAGES.get(0));
    }

    private static PlatformInfo findPlatform(String id) {
        return PLATFORMS.stream().filter(p -> p.id().equals(id)).findFirst().orElse(PLATFORMS.get(0));
    }

    private static String mapLocationToCity(String district, String stateName, String division) {
        String combined = (district + " " + stateName + " " + division).toLowerCase(Locale.ROOT);
        if (combined.matches(".*(delhi|new delhi|gurgaon|gurugram|noida|gautam buddha|faridabad|ghaziabad).*")) return "Delhi NCR";
        if (combined.matches(".*(mumbai|thane|navi mumbai|raigad).*")) return "Mumbai";
        if (combined.matches(".*(bengaluru|bangalore).*")) return "Bengaluru";
        if (combined.matches(".*(hyderabad|rangareddy|medchal|secunderabad).*")) return "Hyderabad";
        if (combined.matches(".*(pune|pimpri).*")) return "Pune";
        if (combined.contains("chennai")) return "Chennai";
        if (combined.matches(".*(kolkata|howrah).*")) return "Kolkata";
        if (combined.contains("jaipur")) return "Jaipur";
        return district.isEmpty() ? stateName : district;
    }

    private static String fallbackCityByPrefix(String pin) {
        String prefix3 = pin.substring(0, 3);
        return switch (prefix3) {
            case "110", "121", "122", "201" -> "Delhi NCR";
            case "400", "401", "410" -> "Mumbai";
            case "560" -> "Bengaluru";
            case "500" -> "Hyderabad";
            case "411", "412" -> "Pune";
            case "600" -> "Chennai";
            case "700", "711" -> "Kolkata";
            case "302" -> "Jaipur";
            case "208" -> "Kanpur";
            case "226" -> "Lucknow";
            case "282" -> "Agra";
            case "380" -> "Ahmedabad";
            case "395" -> "Surat";
            case "452" -> "Indore";
            case "462" -> "Bhopal";
            case "440" -> "Nagpur";
            case "160" -> "Chandigarh";
            case "800" -> "Patna";
            case "751" -> "Bhubaneswar";
            case "682" -> "Kochi";
            case "248" -> "Dehradun";
            case "141" -> "Ludhiana";
            case "221" -> "Varanasi";
            case "781" -> "Guwahati";
            case "834" -> "Ranchi";
            default -> null;
        };
    }

    // Minimal Zero-Dependency JSON & Query Helpers
    private static List<Map<String, String>> readBookings() throws IOException {
        String content = Files.readString(bookingsFile, StandardCharsets.UTF_8).trim();
        List<Map<String, String>> list = new ArrayList<>();
        if (content.isEmpty() || "[]".equals(content)) return list;

        Matcher objMatcher = Pattern.compile("\\{([^}]*)\\}").matcher(content);
        while (objMatcher.find()) {
            Map<String, String> map = parseFlatJsonObject("{" + objMatcher.group(1) + "}");
            if (!map.isEmpty()) list.add(map);
        }
        return list;
    }

    private static String serializeBookings(List<Map<String, String>> list) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < list.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append(serializeBookingObject(list.get(i)));
        }
        sb.append("]");
        return sb.toString();
    }

    private static String serializeBookingObject(Map<String, String> b) {
        StringBuilder sb = new StringBuilder("{");
        int idx = 0;
        for (Map.Entry<String, String> entry : b.entrySet()) {
            if (idx++ > 0) sb.append(",");
            sb.append(jsonString(entry.getKey())).append(":");
            if ("price".equals(entry.getKey())) {
                sb.append(entry.getValue());
            } else {
                sb.append(jsonString(entry.getValue()));
            }
        }
        sb.append("}");
        return sb.toString();
    }

    private static Map<String, String> parseFlatJsonObject(String json) {
        Map<String, String> map = new LinkedHashMap<>();
        Matcher m = Pattern.compile("\"([^\"]+)\"\\s*:\\s*(?:\"((?:\\\\.|[^\"])*)\"|(\\d+))").matcher(json);
        while (m.find()) {
            String key = m.group(1);
            String val = m.group(2) != null ? unescapeJson(m.group(2)) : m.group(3);
            map.put(key, val);
        }
        return map;
    }

    private static String extractFirstJsonString(String json, String key) {
        Matcher m = Pattern.compile("\"" + Pattern.quote(key) + "\"\\s*:\\s*\"((?:\\\\.|[^\"])*)\"").matcher(json);
        return m.find() ? unescapeJson(m.group(1)) : "";
    }

    private static List<String> extractAllPostOfficeNames(String json, int limit) {
        List<String> names = new ArrayList<>();
        Matcher m = Pattern.compile("\"Name\"\\s*:\\s*\"((?:\\\\.|[^\"])*)\"").matcher(json);
        while (m.find() && names.size() < limit) {
            names.add(unescapeJson(m.group(1)));
        }
        return names;
    }

    private static String unescapeJson(String s) {
        return s.replace("\\\"", "\"").replace("\\\\", "\\").replace("\\n", "\n").replace("\\/", "/");
    }

    private static String jsonString(String s) {
        if (s == null) return "\"\"";
        return "\"" + s.replace("\\", "\\\\")
                .replace("\"", "\\\"")
                .replace("\n", "\\n")
                .replace("\r", "") + "\"";
    }

    private static String toJsonStringArray(List<String> items) {
        StringBuilder sb = new StringBuilder("[");
        for (int i = 0; i < items.size(); i++) {
            if (i > 0) sb.append(",");
            sb.append(jsonString(items.get(i)));
        }
        sb.append("]");
        return sb.toString();
    }

    private static Map<String, String> parseQuery(String rawQuery) {
        Map<String, String> map = new LinkedHashMap<>();
        if (rawQuery == null || rawQuery.isEmpty()) return map;
        for (String pair : rawQuery.split("&")) {
            String[] parts = pair.split("=", 2);
            String k = URLDecoder.decode(parts[0], StandardCharsets.UTF_8);
            String v = parts.length > 1 ? URLDecoder.decode(parts[1], StandardCharsets.UTF_8) : "";
            map.put(k, v);
        }
        return map;
    }

    private static String readBody(InputStream is) throws IOException {
        return new String(is.readAllBytes(), StandardCharsets.UTF_8);
    }

    private static void addCorsHeaders(Headers headers) {
        headers.set("Access-Control-Allow-Origin", "*");
        headers.set("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
        headers.set("Access-Control-Allow-Headers", "Content-Type");
    }

    private static void sendJson(HttpExchange ex, int status, String json) throws IOException {
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        ex.getResponseHeaders().set("Content-Type", "application/json; charset=utf-8");
        ex.sendResponseHeaders(status, bytes.length);
        try (OutputStream os = ex.getResponseBody()) {
            os.write(bytes);
        }
    }

    private static String guessContentType(String filename) {
        if (filename.endsWith(".html")) return "text/html; charset=utf-8";
        if (filename.endsWith(".css")) return "text/css; charset=utf-8";
        if (filename.endsWith(".js")) return "application/javascript; charset=utf-8";
        if (filename.endsWith(".json")) return "application/json; charset=utf-8";
        if (filename.endsWith(".md")) return "text/markdown; charset=utf-8";
        if (filename.endsWith(".png")) return "image/png";
        if (filename.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }
}
