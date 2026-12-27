import sys, json
sys.path.insert(0, ".")
import tests.test_all as t
t.test_ars(); t.test_parsers_and_matching(); t.test_history_and_changes(); t.test_servicios(); t.test_hardware_json(); t.test_categorias_pc_armadas(); t.test_hardware_especificaciones()
t.test_mejoras_27_12_k2(); t.test_mejoras_27_12_bajas_de_la_portada(); t.test_mejoras_27_12_orden_y_mismo_chip(); t.test_mejoras_27_12_mayusculas_a_letra_normal()   # mejoras 27/12: antes de la lista, que corta en la prueba que necesita rapidfuzz
for _n in ("test_auditoria_18_12_k1_lecturas_incompletas_y_tiendas_sin_leer", "test_auditoria_18_12_reputacion_vieja_avisa_sin_frenar", "test_auditoria_18_12_k8_cooler_y_fichas_duplicadas", "test_auditoria_18_12_k3_precios_de_lista_transferencia_y_raros", "test_auditoria_18_12_k2_numero_de_parte_no_cruza_categorias", "test_auditoria_18_12_k9_subida_de_datos_visible", "test_revision_16_12_bajas_que_la_ficha_no_llama_oferta", "test_actualizacion_58_minimo_historico", "test_fichas_sin_404", "test_actualizacion_55_rendimiento", "test_actualizacion_55_bajas", "test_actualizacion_55_fotos", "test_actualizacion_55_agrupado", "test_actualizacion_54_categorias", "test_actualizacion_54_backup_transferencia", "test_actualizacion_51_combo_no_se_une_al_procesador", "test_actualizacion_51_monitores_y_fuentes", "test_actualizacion_51_categorias", "test_actualizacion_51_ids_estables", "test_actualizacion_51_cambios_reales", "test_actualizacion_50_datos", "test_actualizacion_50_agrupacion", "test_actualizacion_49_mym", "test_actualizacion_47_icecat_corte_de_red", "test_actualizacion_47_icecat_notebooks", "test_actualizacion_47_armytech_raiz", "test_actualizacion_47_cuotas_tiendanube_datos", "test_actualizacion_47_notebooks_peso_y_bateria", "test_actualizacion_47_mercadolibre_sin_secretos", "test_actualizacion_47_quantum", "test_actualizacion_46_celular", "test_actualizacion_46_conectadas", "test_actualizacion_46_confiabilidad", "test_actualizacion_45_auditoria", "test_actualizacion_44_celular", "test_actualizacion_43_guias_de_precios", "test_actualizacion_43_precio_objetivo", "test_actualizacion_42_mismas_palabras", "test_actualizacion_42_dolar_y_cruces", "test_actualizacion_42_tiendas", "test_actualizacion_42_tiendas_en_paralelo", "test_actualizacion_41_vistas_y_guia", "test_actualizacion_40_velocidad_e_interfaz", "test_actualizacion_39_kyranohard", "test_actualizacion_38_fichas_fotos_cuotas_marcas", "test_actualizacion_37_paginado_y_nickhard", "test_actualizacion_36_buscador_y_armado", "test_actualizacion_35_fotos_y_armado", "test_actualizacion_32_cuentas", "test_actualizacion_31_paginas", "test_actualizacion_30", "test_armalo_vos_actualizacion_29", "test_catalogo_armar", "test_limpieza_actualizacion_27", "test_resumen_portada", "test_icecat", "test_fichas_desde_descripcion_de_tienda", "test_goldentech_guarda_descripcion_de_perifericos", "test_categoria_por_tipo_al_inicio", "test_fichas_placas_madre", "test_fichas_placas_madre_gigabyte_asus", "test_tiendas_nuevas_actualizacion_15", "test_presupuesto_de_tiempo", "test_xtpc_corta_en_el_relleno", "test_fichas_perifericos", "test_correccion_de_categorias", "test_estructura_del_sitio", "test_datos_danados_no_se_publican", "test_resumen_semanal", "test_telegram_bajas", "test_velocidad_categorias_19_12", "test_aviso_precios_congelados", "test_katech_parse", "test_tiendas_woocommerce_nuevas", "test_venex_parse", "test_gamingcity_parse", "test_netgaming_parse", "test_tiendas_nuevas_se_cruzan_con_cuidado", "test_imagenes", "test_limpieza_catalogo", "test_cruce_entre_tiendas", "test_aviso_precios_muy_distintos", "test_cruce_no_mezcla_productos_distintos", "test_logg_marcado_actual", "test_precio_inusual", "test_logg_paginacion", "test_procesador_con_graficos_radeon_no_es_placa", "test_goldentech_parse", "test_armytech_parse", "test_tiendas_nuevas_no_cruzan_por_sku_interno", "test_stores_json_reputacion_verificable", "test_specs_normalize_units_and_provenance", "test_specs_variants_and_contradictions", "test_specs_attach_only_exact_sku", "test_specs_cache_ttl_and_blocked_source", "test_auditoria_18_12_diseno_celular_accesibilidad", "test_revision_16_12_tanda3_portada_con_bajas", "test_revision_16_12_tanda3_letra_y_flotantes", "test_actualizacion_58_diseno"):
    getattr(t, _n)()
import shutil, subprocess
from scrapers import specs as _sp   # el JS prueba contra la salida real del módulo de fichas
_items = _sp.build_items(t._CHARS, t._NB, "2026-10-23")
json.dump({"v": 1, "items": _items}, open("tests/fixtures/specs_out.json", "w"), ensure_ascii=False)
if shutil.which("node"):
    subprocess.run([sys.executable, "tests/make_fixture.py"], check=True)
    subprocess.run(["node", "tests/test_js.js"], check=True)   # armado, buscador y comparador
    subprocess.run(["node", "tests/test_assistant.js"], check=True)   # asistente virtual
    subprocess.run(["node", "tests/test_worker.mjs"], check=True)     # proxy opcional de IA
    # la animación 3D es un módulo: se revisa que no tenga errores de sintaxis (si los tuviera, la portada no la muestra)
    import tempfile, os as _os
    with tempfile.TemporaryDirectory() as _d:
        _m = _os.path.join(_d, "hero3d.mjs"); shutil.copy("site/js/hero3d.js", _m)
        subprocess.run(["node", "--check", _m], check=True)
    print("animación 3D: sintaxis OK")
    subprocess.run(["node", "--check", "site/js/quickview.js"], check=True)
    subprocess.run(["node", "--check", "site/js/icons.js"], check=True)
    subprocess.run(["node", "--check", "site/js/combo.js"], check=True)   # desplegable con buscador y fotos (act. 35)
    subprocess.run(["node", "--check", "site/js/search.js"], check=True)  # autocompletado de los buscadores (act. 36)
    subprocess.run(["node", "tests/test_facets.js"], check=True)     # filtros por categoría de Productos   # vista rápida (Seguir precio / Agregar a mi lista)
    subprocess.run([sys.executable, "data_src/verified_src.py"], check=True, stdout=subprocess.DEVNULL)   # tabla verificada con fuentes oficiales
    subprocess.run(["node", "--check", "site/js/builder.js"], check=True)
    subprocess.run(["node", "tests/test_builder.js"], check=True)    # «Armalo vos»: compatibilidad pieza por pieza
    subprocess.run(["node", "tests/test_history.js"], check=True)    # «Mi historial»
    subprocess.run(["node", "tests/test_account.js"], check=True)    # cuentas: sincronización y claves
    subprocess.run(["node", "--check", "site/js/account.js"], check=True)
    subprocess.run(["node", "tests/test_carga.js"], check=True)      # act. 55: qué baja Productos y el cargador del asistente
    subprocess.run(["node", "tests/test_busqueda.js"], check=True)   # auditoría 18/12: búsqueda, tiendas y Atrás en Productos
    subprocess.run(["node", "--check", "site/js/layout.js"], check=True)
else:
    print("AVISO: node no está instalado; se omiten las pruebas de JavaScript")
print("tests OK")
