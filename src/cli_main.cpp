#include "PackageManager/PackageManager/PackageManager.hpp"
#include "PackageManager/Benchmark/BenchmarkRunner.hpp"

#include <iostream>
#include <fstream>
#include <string>
#include <string_view>
#include <sstream>
#include <vector>
#include <unordered_map>
#include <cctype>

enum class JsonType { Null, Bool, Number, String, Array, Object };

struct Json {
    JsonType type = JsonType::Null;
    bool b = false;
    double num = 0;
    std::string s;
    std::vector<Json> a;
    std::unordered_map<std::string, Json> o;

    const Json& operator[](const std::string& key) const {
        static const Json null_val;
        auto it = o.find(key);
        return it != o.end() ? it->second : null_val;
    }
};

class JsonParser {
    std::string_view src;
    std::size_t pos = 0;

    void skip_ws() {
        while (pos < src.size() && (src[pos] == ' ' || src[pos] == '\t' || src[pos] == '\n' || src[pos] == '\r')) {
            ++pos;
        }
    }

    char peek() { skip_ws(); return pos < src.size() ? src[pos] : '\0'; }
    char get() { skip_ws(); return pos < src.size() ? src[pos++] : '\0'; }

    std::string parse_string() {
        if (get() != '"') return "";
        std::string res;
        while (pos < src.size()) {
            char c = src[pos++];
            if (c == '"') break;
            if (c == '\\' && pos < src.size()) {
                char esc = src[pos++];
                switch (esc) {
                    case '"': res += '"'; break;
                    case '\\': res += '\\'; break;
                    case '/': res += '/'; break;
                    case 'b': res += '\b'; break;
                    case 'f': res += '\f'; break;
                    case 'n': res += '\n'; break;
                    case 'r': res += '\r'; break;
                    case 't': res += '\t'; break;
                    case 'u': {
                        if (pos + 4 <= src.size()) pos += 4;
                        break;
                    }
                    default: res += esc; break;
                }
            } else {
                res += c;
            }
        }
        return res;
    }

public:
    explicit JsonParser(std::string_view s) : src(s) {}

    Json parse() {
        skip_ws();
        char c = peek();
        if (c == '"') {
            Json j; j.type = JsonType::String; j.s = parse_string(); return j;
        }
        if (c == '{') {
            get();
            Json j; j.type = JsonType::Object;
            skip_ws();
            if (peek() == '}') { get(); return j; }
            while (pos < src.size()) {
                std::string key = parse_string();
                skip_ws();
                if (get() != ':') break;
                j.o[key] = parse();
                skip_ws();
                char sep = get();
                if (sep == '}') break;
                if (sep != ',') break;
            }
            return j;
        }
        if (c == '[') {
            get();
            Json j; j.type = JsonType::Array;
            skip_ws();
            if (peek() == ']') { get(); return j; }
            while (pos < src.size()) {
                j.a.push_back(parse());
                skip_ws();
                char sep = get();
                if (sep == ']') break;
                if (sep != ',') break;
            }
            return j;
        }
        if (c == 't') {
            pos += 4;
            Json j; j.type = JsonType::Bool; j.b = true; return j;
        }
        if (c == 'f') {
            pos += 5;
            Json j; j.type = JsonType::Bool; j.b = false; return j;
        }
        if (c == 'n') {
            pos += 4;
            return Json{};
        }
        std::size_t start = pos;
        while (pos < src.size() && (std::isdigit(src[pos]) || src[pos] == '-' || src[pos] == '.' || src[pos] == 'e' || src[pos] == 'E' || src[pos] == '+')) {
            ++pos;
        }
        Json j; j.type = JsonType::Number;
        try { j.num = std::stod(std::string(src.substr(start, pos - start))); } catch (...) {}
        return j;
    }
};

static bool load_catalog_from_json_file(PackageCatalog& catalog, const std::filesystem::path& path) {
    std::ifstream in(path);
    if (!in.is_open()) return false;
    std::string content((std::istreambuf_iterator<char>(in)), {});
    JsonParser parser(content);
    Json root = parser.parse();
    if (root.type != JsonType::Array) return false;

    for (const auto& item : root.a) {
        std::string name = item["name"].s;
        auto ver_res = Version::parse(item["version"].s);
        if (!ver_res) continue;
        std::string desc = item["description"].s;
        Package pkg(name, *ver_res, desc);

        // dependencies
        for (const auto& dep : item["dependencies"].a) {
            std::string dname = dep["name"].s;
            std::string dop = dep["op"].s;
            auto dver_res = Version::parse(dep["version"].s);
            if (!dver_res) continue;
            VersionOp op = VersionOp::EQUAL;
            if (dop == ">=") op = VersionOp::GREATER_EQUAL;
            else if (dop == "<=") op = VersionOp::LESS_EQUAL;
            else if (dop == ">") op = VersionOp::GREATER;
            else if (dop == "<") op = VersionOp::LESS;
            else if (dop == "ANY" || dop == "*") op = VersionOp::ANY;
            pkg.add_dependency(Requirement(dname, op, *dver_res));
        }

        // conflicts
        for (const auto& conf : item["conflicts"].a) {
            std::string cname = conf["name"].s;
            std::string cop = conf["op"].s;
            auto cver_res = Version::parse(conf["version"].s);
            if (!cver_res) continue;
            VersionOp op = VersionOp::EQUAL;
            if (cop == ">=") op = VersionOp::GREATER_EQUAL;
            else if (cop == "<=") op = VersionOp::LESS_EQUAL;
            else if (cop == ">") op = VersionOp::GREATER;
            else if (cop == "<") op = VersionOp::LESS;
            else if (cop == "ANY" || cop == "*") op = VersionOp::ANY;
            pkg.add_conflict(Requirement(cname, op, *cver_res));
        }

        // replaces
        for (const auto& rep : item["replaces"].a) {
            pkg.add_replaces(rep.s);
        }

        // files
        for (const auto& f : item["files"].a) {
            pkg.add_file(f["path"].s, f["content"].s, f["executable"].b);
        }

        (void)catalog.add_package(pkg);
    }
    return true;
}

// Простой безопасный JSON-экранировщик строк
static std::string json_escape(const std::string& s) {
    std::ostringstream o;
    for (char c : s) {
        switch (c) {
            case '"': o << "\\\""; break;
            case '\\': o << "\\\\"; break;
            case '\b': o << "\\b"; break;
            case '\f': o << "\\f"; break;
            case '\n': o << "\\n"; break;
            case '\r': o << "\\r"; break;
            case '\t': o << "\\t"; break;
            default:
                if ('\x00' <= c && c <= '\x1f') {
                    o << "\\u00" << std::hex << (int)(unsigned char)c;
                } else {
                    o << c;
                }
        }
    }
    return o.str();
}

static std::string package_to_json(const Package& pkg) {
    std::ostringstream out;
    out << "{\n";
    out << "  \"name\": \"" << json_escape(pkg.get_name()) << "\",\n";
    out << "  \"version\": \"" << json_escape(pkg.get_version().to_string()) << "\",\n";
    out << "  \"description\": \"" << json_escape(pkg.get_description()) << "\",\n";

    // Dependencies
    out << "  \"dependencies\": [";
    const auto& deps = pkg.get_dependencies();
    for (int i = 0; i < deps.get_length(); ++i) {
        if (i > 0) out << ", ";
        out << "{\"name\": \"" << json_escape(deps[i].package_name) << "\", "
            << "\"op\": \"" << json_escape(version_op_to_string(deps[i].op)) << "\", "
            << "\"version\": \"" << json_escape(deps[i].version.to_string()) << "\"}";
    }
    out << "],\n";

    // Conflicts
    out << "  \"conflicts\": [";
    const auto& confs = pkg.get_conflicts();
    for (int i = 0; i < confs.get_length(); ++i) {
        if (i > 0) out << ", ";
        out << "{\"name\": \"" << json_escape(confs[i].package_name) << "\", "
            << "\"op\": \"" << json_escape(version_op_to_string(confs[i].op)) << "\", "
            << "\"version\": \"" << json_escape(confs[i].version.to_string()) << "\"}";
    }
    out << "],\n";

    // Replaces
    out << "  \"replaces\": [";
    const auto& reps = pkg.get_replaces();
    for (int i = 0; i < reps.get_length(); ++i) {
        if (i > 0) out << ", ";
        out << "\"" << json_escape(reps[i]) << "\"";
    }
    out << "],\n";

    // Files
    out << "  \"files\": [";
    const auto& files = pkg.get_files();
    for (int i = 0; i < files.get_length(); ++i) {
        if (i > 0) out << ", ";
        out << "{\"path\": \"" << json_escape(files[i].path) << "\", "
            << "\"content\": \"" << json_escape(files[i].content) << "\", "
            << "\"executable\": " << (files[i].executable ? "true" : "false") << "}";
    }
    out << "]\n";
    out << "}";
    return out.str();
}

static mutable_array_sequence<Package> collect_all_packages(const PackageCatalog& catalog) {
    mutable_array_sequence<Package> all;
    const auto& names = catalog.get_package_names();
    for (int i = 0; i < names.get_length(); ++i) {
        auto vers_res = catalog.get_versions(names[i]);
        if (vers_res) {
            for (int v = 0; v < vers_res->get_length(); ++v) {
                all.append((*vers_res)[v]);
            }
        }
    }
    return all;
}

int main(int argc, char* argv[]) {
    std::filesystem::path sandbox_dir = "sandbox_data";
    std::filesystem::path state_file = "installed_registry.bin";

    PackageManager pm(sandbox_dir, state_file);

    std::filesystem::path presets_file = "web/demo_presets.json";
    if (!std::filesystem::exists(presets_file)) {
        presets_file = "../web/demo_presets.json";
    }
    load_catalog_from_json_file(pm.get_catalog(), presets_file);

    if (argc < 2) {
        std::cerr << "Usage: package_manager_cli [--catalog|--installed|--plan <pkg>|--install <pkg>|--uninstall <pkg>|--full-graph|--benchmark]\n";
        return 1;
    }

    std::string cmd = argv[1];

    if (cmd == "--catalog") {
        auto all = collect_all_packages(pm.get_catalog());
        std::cout << "[\n";
        for (int i = 0; i < all.get_length(); ++i) {
            if (i > 0) std::cout << ",\n";
            std::cout << package_to_json(all[i]);
        }
        std::cout << "\n]\n";
        return 0;
    }

    if (cmd == "--installed") {
        const auto& names = pm.get_registry().get_installed_names();
        std::cout << "{\n  \"installed\": [\n";
        for (int i = 0; i < names.get_length(); ++i) {
            auto pkg_res = pm.get_registry().get_installed(names[i]);
            if (pkg_res) {
                if (i > 0) std::cout << ",\n";
                std::cout << package_to_json(*pkg_res);
            }
        }
        std::cout << "\n  ]\n}\n";
        return 0;
    }

    if (cmd == "--plan" && argc >= 3) {
        std::string pkg_req = argv[2];
        if (argc >= 4) {
            pkg_req += " == " + std::string(argv[3]);
        }
        auto req_res = Requirement::parse(pkg_req);
        auto plan_res = req_res ? pm.plan_install(*req_res) : pm.plan_install(pkg_req);
        if (!plan_res) {
            std::cout << "{\n  \"success\": false,\n  \"error\": \"" << json_escape(plan_res.error()) << "\"\n}\n";
            return 0;
        }

        const auto& plan = *plan_res;
        std::cout << "{\n";
        std::cout << "  \"success\": true,\n";
        std::cout << "  \"target\": \"" << json_escape(pkg_req) << "\",\n";

        // install_order
        std::cout << "  \"install_order\": [\n";
        for (int i = 0; i < plan.install_order.get_length(); ++i) {
            if (i > 0) std::cout << ",\n";
            std::cout << package_to_json(plan.install_order[i]);
        }
        std::cout << "\n  ],\n";

        // remove_order
        std::cout << "  \"remove_order\": [";
        for (int i = 0; i < plan.remove_order.get_length(); ++i) {
            if (i > 0) std::cout << ", ";
            std::cout << "\"" << json_escape(plan.remove_order[i]) << "\"";
        }
        std::cout << "],\n";

        // dependency graph edges for the plan
        auto dep_graph = pm.get_dependency_graph(plan);
        std::cout << "  \"dep_edges\": [\n";
        auto vertices = dep_graph.get_vertices();
        bool first_edge = true;
        for (int i = 0; i < vertices.get_length(); ++i) {
            std::string u = vertices[i];
            auto neighbors = dep_graph.get_neighbors(u);
            if (neighbors) {
                for (int n = 0; n < neighbors->get_length(); ++n) {
                    if (!first_edge) std::cout << ",\n";
                    first_edge = false;
                    std::cout << "    {\"source\": \"" << json_escape(u) << "\", \"target\": \"" << json_escape((*neighbors)[n].vertex) << "\"}";
                }
            }
        }
        std::cout << "\n  ],\n";

        // conflict graph edges for the plan
        auto conf_graph = pm.get_conflict_graph(plan);
        std::cout << "  \"conflict_edges\": [\n";
        auto conf_vertices = conf_graph.get_vertices();
        bool first_conf = true;
        for (int i = 0; i < conf_vertices.get_length(); ++i) {
            std::string u = conf_vertices[i];
            auto neighbors = conf_graph.get_neighbors(u);
            if (neighbors) {
                for (int n = 0; n < neighbors->get_length(); ++n) {
                    std::string v = (*neighbors)[n].vertex;
                    if (u < v) { // выводим каждое ребро 1 раз
                        if (!first_conf) std::cout << ",\n";
                        first_conf = false;
                        std::cout << "    {\"u\": \"" << json_escape(u) << "\", \"v\": \"" << json_escape(v) << "\"}";
                    }
                }
            }
        }
        std::cout << "\n  ]\n";
        std::cout << "}\n";
        return 0;
    }

    if (cmd == "--install" && argc >= 3) {
        std::string pkg_req = argv[2];
        if (argc >= 4) {
            pkg_req += " == " + std::string(argv[3]);
        }
        auto req_res = Requirement::parse(pkg_req);
        auto res = req_res ? pm.install(*req_res) : pm.install(pkg_req);
        if (!res) {
            std::cout << "{\n  \"success\": false,\n  \"error\": \"" << json_escape(res.error()) << "\"\n}\n";
        } else {
            std::cout << "{\n  \"success\": true,\n  \"message\": \"Пакет '" << json_escape(pkg_req) << "' успешно установлен\"\n}\n";
        }
        return 0;
    }

    if (cmd == "--uninstall" && argc >= 3) {
        std::string pkg_name = argv[2];
        auto res = pm.uninstall(pkg_name);
        if (!res) {
            std::cout << "{\n  \"success\": false,\n  \"error\": \"" << json_escape(res.error()) << "\"\n}\n";
        } else {
            std::cout << "{\n  \"success\": true,\n  \"message\": \"Пакет '" << json_escape(pkg_name) << "' успешно удален\"\n}\n";
        }
        return 0;
    }

    if (cmd == "--plan-remove" && argc >= 3) {
        std::string pkg_name = argv[2];
        auto plan_res = pm.plan_remove(pkg_name);
        if (!plan_res) {
            std::cout << "{\n  \"success\": false,\n  \"error\": \"" << json_escape(plan_res.error()) << "\"\n}\n";
            return 0;
        }
        const auto& plan = *plan_res;
        auto print_pkgs = [](const char* key, const mutable_array_sequence<Package>& list, bool trailing_comma) {
            std::cout << "  \"" << key << "\": [\n";
            for (int i = 0; i < list.get_length(); ++i) {
                if (i > 0) std::cout << ",\n";
                std::cout << package_to_json(list[i]);
            }
            std::cout << "\n  ]" << (trailing_comma ? ",\n" : "\n");
        };

        std::cout << "{\n";
        std::cout << "  \"success\": true,\n";
        std::cout << "  \"target\": \"" << json_escape(plan.target_package) << "\",\n";
        std::cout << "  \"has_dependents\": " << (plan.dependent_packages.get_length() > 0 ? "true" : "false") << ",\n";
        print_pkgs("remove_order", plan.remove_order, true);
        print_pkgs("dependent_packages", plan.dependent_packages, true);
        print_pkgs("unused_deps", plan.unused_deps, false);
        std::cout << "}\n";
        return 0;
    }

    if (cmd == "--uninstall-cascade" && argc >= 3) {
        std::string pkg_name = argv[2];
        bool with_unused = (argc >= 4 && std::string(argv[3]) == "--with-unused");
        auto res = pm.uninstall_cascade(pkg_name, with_unused);
        if (!res) {
            std::cout << "{\n  \"success\": false,\n  \"error\": \"" << json_escape(res.error()) << "\"\n}\n";
        } else {
            std::cout << "{\n  \"success\": true,\n  \"removed\": [";
            for (int i = 0; i < res->get_length(); ++i) {
                if (i > 0) std::cout << ", ";
                std::cout << "\"" << json_escape((*res)[i]) << "\"";
            }
            std::cout << "],\n  \"message\": \"Каскадное удаление завершено\"\n}\n";
        }
        return 0;
    }

    if (cmd == "--uninstall-all") {
        auto res = pm.uninstall_all();
        if (!res) {
            std::cout << "{\n  \"success\": false,\n  \"error\": \"" << json_escape(res.error()) << "\"\n}\n";
        } else {
            std::cout << "{\n  \"success\": true,\n  \"removed\": [";
            for (int i = 0; i < res->get_length(); ++i) {
                if (i > 0) std::cout << ", ";
                std::cout << "\"" << json_escape((*res)[i]) << "\"";
            }
            std::cout << "],\n  \"message\": \"Все установленные пакеты и файлы удалены\"\n}\n";
        }
        return 0;
    }

    if (cmd == "--full-graph") {
        const auto& names = pm.get_catalog().get_package_names();
        std::cout << "{\n";
        std::cout << "  \"nodes\": [\n";
        for (int i = 0; i < names.get_length(); ++i) {
            if (i > 0) std::cout << ",\n";
            std::string name = names[i];
            auto vers_res = pm.get_catalog().get_versions(name);
            bool is_installed = pm.get_registry().is_installed(name);
            auto best_res = pm.get_catalog().find_best_match(Requirement(name));
            std::string best_ver = best_res ? best_res->get_version().to_string() : "1.0.0";
            std::string desc = best_res ? best_res->get_description() : "";

            std::cout << "    {\"id\": \"" << json_escape(name) << "\", "
                      << "\"name\": \"" << json_escape(name) << "\", "
                      << "\"version\": \"" << json_escape(best_ver) << "\", "
                      << "\"versions\": [";
            if (vers_res) {
                for (int v = 0; v < vers_res->get_length(); ++v) {
                    if (v > 0) std::cout << ", ";
                    std::cout << "\"" << json_escape((*vers_res)[v].get_version().to_string()) << "\"";
                }
            }
            std::cout << "], "
                      << "\"description\": \"" << json_escape(desc) << "\", "
                      << "\"installed\": " << (is_installed ? "true" : "false") << "}";
        }
        std::cout << "\n  ],\n";

        std::cout << "  \"edges\": [\n";
        bool first = true;
        for (int i = 0; i < names.get_length(); ++i) {
            std::string name = names[i];
            auto best_res = pm.get_catalog().find_best_match(Requirement(name));
            if (!best_res) continue;
            const auto& p = *best_res;
            const auto& deps = p.get_dependencies();
            for (int d = 0; d < deps.get_length(); ++d) {
                if (!first) std::cout << ",\n";
                first = false;
                std::cout << "    {\"source\": \"" << json_escape(p.get_name()) << "\", "
                          << "\"target\": \"" << json_escape(deps[d].package_name) << "\", "
                          << "\"type\": \"dependency\"}";
            }

            const auto& confs = p.get_conflicts();
            for (int c = 0; c < confs.get_length(); ++c) {
                if (!first) std::cout << ",\n";
                first = false;
                std::cout << "    {\"source\": \"" << json_escape(p.get_name()) << "\", "
                          << "\"target\": \"" << json_escape(confs[c].package_name) << "\", "
                          << "\"type\": \"conflict\"}";
            }

            const auto& reps = p.get_replaces();
            for (int r = 0; r < reps.get_length(); ++r) {
                if (!first) std::cout << ",\n";
                first = false;
                std::cout << "    {\"source\": \"" << json_escape(p.get_name()) << "\", "
                          << "\"target\": \"" << json_escape(reps[r]) << "\", "
                          << "\"type\": \"replaces\"}";
            }
        }
        std::cout << "\n  ]\n";
        std::cout << "}\n";
        return 0;
    }

    if (cmd == "--benchmark") {
        BenchmarkRunner runner;
        int sizes[] = {10, 25, 50, 100, 200, 400};
        std::cout << "{\n  \"results\": [\n";
        for (int i = 0; i < 6; ++i) {
            int n = sizes[i];
            auto res = runner.run_single(n);
            if (i > 0) std::cout << ",\n";
            std::cout << "    {\n"
                      << "      \"n\": " << res.package_count << ",\n"
                      << "      \"edges\": " << res.edge_count << ",\n"
                      << "      \"cycle_us\": " << res.cycle_detection_us << ",\n"
                      << "      \"top_sort_us\": " << res.topological_sort_us << ",\n"
                      << "      \"resolve_us\": " << res.resolution_time_us << "\n"
                      << "    }";
        }
        std::cout << "\n  ]\n}\n";
        return 0;
    }

    std::cerr << "Unknown command: " << cmd << "\n";
    return 1;
}
