from sharepoint.reader import CsvReader


def test_lineas_corruptas_se_omiten_y_el_resto_se_carga():
    csv = "a;b;c\r\n1;x;y\r\n2;x;y;z;w;v\r\n3;x;y\r\n".encode("utf-8-sig")
    df = CsvReader._parsear("T.csv", csv)
    assert list(df["a"]) == ["1", "3"]


def test_csv_sano_se_lee_igual():
    df = CsvReader._parsear("T.csv", "a;b\r\n1;\r\n".encode("utf-8-sig"))
    assert df.iloc[0].tolist() == ["1", ""]
