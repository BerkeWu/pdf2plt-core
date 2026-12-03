// Runs the C++ core on page dumps written by tests/dump_pages.js (meta.json + p<i>.rgb) and writes the PLT.
// usage: p2p_dump_test <dumpdir> <out.plt> [all]
#include "../cpp/p2p.h"
#include <chrono>
#include <cstdio>
#include <fstream>
#include <iostream>
#include <regex>
#include <sstream>

static std::vector<uint8_t> slurp(const std::string& p) { std::ifstream f(p, std::ios::binary); return {std::istreambuf_iterator<char>(f), {}}; }

int main(int argc, char** argv) {
    if (argc < 3) return 2;
    const std::string dir = argv[1]; const bool keepAll = argc > 3 && std::string(argv[3]) == "all";
    const auto mb = slurp(dir + "/meta.json"); std::string meta(mb.begin(), mb.end());
    std::vector<p2p::PageImage> pages; std::regex re("\\{\"w\":(\\d+),\"h\":(\\d+),\"dpi\":([0-9.]+)");
    for (std::sregex_iterator it(meta.begin(), meta.end(), re), e; it != e; ++it) { p2p::PageImage p; p.w = std::stoi((*it)[1]); p.h = std::stoi((*it)[2]); p.dpi = std::stod((*it)[3]); pages.push_back(std::move(p)); }
    for (size_t i = 0; i < pages.size(); i++) pages[i].rgb = slurp(dir + "/p" + std::to_string(i) + ".rgb");
    { std::ifstream tf(dir + "/texts.tsv"); std::string line; while (std::getline(tf, line)) { std::istringstream ss(line); int pg; p2p::TextItem t; std::string str; if (!(ss >> pg >> t.x >> t.y >> t.fs)) continue; ss.get(); std::getline(ss, t.str); if (pg < (int)pages.size()) pages[pg].texts.push_back(t); } }
    auto t0 = std::chrono::steady_clock::now();
    std::vector<const p2p::PageImage*> ptrs; for (auto& p : pages) ptrs.push_back(&p);
    auto plan = p2p::planFromLabels(pages);
    if (plan) { ptrs.clear(); for (int i : plan->keep) ptrs.push_back(&pages[i]); std::printf("labels %dx%d\n", plan->rows, plan->cols); }
    p2p::PreppedSet set = p2p::prepare(ptrs);
    p2p::Layout L = plan ? p2p::labelLayout(set, plan->cells) : p2p::inferLayout(set);
    std::printf("layout %dx%d lead %d trail %d colMajor %d ok %d conf %.3f ow H %d V %d\n", L.grid.rows, L.grid.cols, L.best.lead, L.best.trail, L.best.colMajor, L.ok, L.confidence, L.overlapPx.H, L.overlapPx.V);
    p2p::FinishOpts fo; fo.keepOuter = true; fo.keepAll = keepAll;
    p2p::Result r = p2p::finish(set, L, fo);
    auto t1 = std::chrono::steady_clock::now();
    std::ofstream(argv[2], std::ios::binary) << r.plt;
    std::printf("ow2 H %d V %d lines %zu %.0fx%.0f mm  (%.1fs)\n", r.ow2.H, r.ow2.V, r.lines.size(), r.widthMm, r.heightMm, std::chrono::duration<double>(t1 - t0).count());
}
